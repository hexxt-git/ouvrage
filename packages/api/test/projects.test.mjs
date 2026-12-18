import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { appRouter, createCallerFactory, createDataSource } from "../dist/index.js";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";
const PAGE = 24;
const SAMPLES = 5;
const SAMPLE_DOCUMENTS = 17;

let db;
const member = `test-${randomUUID()}`;
const outsider = `test-${randomUUID()}`;
const [organizationId, otherId] = [randomUUID(), randomUUID()];

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    await db.runMigrations({ transaction: "each" });
    for (const [user, organization] of [
        [member, organizationId],
        [outsider, otherId],
    ]) {
        await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, 'T', $2)`, [
            user,
            `${user}@example.com`,
        ]);
        await db.query(`INSERT INTO "organization" ("id", "name", "slug") VALUES ($1, 'O', $1)`, [
            organization,
        ]);
        await db.query(`INSERT INTO "member" ("id", "organizationId", "userId") VALUES ($1, $2, $3)`, [
            randomUUID(),
            organization,
            user,
        ]);
    }
});

after(async () => {
    if (skip) return;
    await db.query(`DELETE FROM "organization" WHERE "id" = ANY($1)`, [[organizationId, otherId]]);
    await db.query(`DELETE FROM "user" WHERE "id" = ANY($1)`, [[member, outsider]]);
    await db.destroy();
});

const caller = (id, activeOrganizationId) =>
    createCallerFactory(appRouter)({
        db,
        session: { user: { id, email: `${id}@example.com`, name: "T" }, activeOrganizationId },
        storage: {},
        draft: async () => [],
    });

test("a created project is stored, logged, and first in its own workspace only", { skip }, async () => {
    const mine = caller(member, organizationId);
    const { id } = await mine.projects.create({
        name: "  Port of Oran ",
        client: "Port",
        brief: "A new quay.",
        kinds: ["cdc", "prd"],
        memberIds: [outsider],
    });
    const { entries, total, counts } = await mine.projects.list({});
    assert.equal(entries[0].id, id);
    assert.equal(entries[0].name, "Port of Oran");
    assert.deepEqual(entries[0].people, [{ name: "T", email: `${member}@example.com` }]);
    assert.equal(total, SAMPLES + 1);
    assert.equal(counts.notStarted, 2);
    assert.equal((await mine.projects.recent())[0].id, id);
    assert.equal((await mine.overview.get()).documents, SAMPLE_DOCUMENTS + 2);
    const [entry] = (await mine.logs.list({ area: "project" })).entries;
    assert.deepEqual([entry.action, entry.subject], ["project.created", "Port of Oran"]);

    const { name, brief, status, documents } = await mine.projects.get({ id });
    assert.deepEqual(
        { name, brief, status },
        { name: "Port of Oran", brief: "A new quay.", status: "notStarted" },
    );
    assert.deepEqual(
        documents.map(({ kind, title, status }) => [kind, title, status]),
        [
            ["cdc", null, "planned"],
            ["prd", null, "planned"],
        ],
    );
    assert.equal((await mine.projects.get({ id: "atlas" })).name, "Atlas Mobile App");
    await assert.rejects(caller(outsider, otherId).projects.get({ id }), { code: "NOT_FOUND" });
    const theirs = await caller(outsider, otherId).projects.list({});
    assert.equal(theirs.total, SAMPLES);
    await assert.rejects(caller(outsider, organizationId).projects.list({}), { code: "FORBIDDEN" });
    await assert.rejects(mine.projects.create({ name: "  ", client: "" }), { code: "BAD_REQUEST" });
});

test("chosen colleagues are on the project until they leave the workspace", { skip }, async () => {
    const mine = caller(member, organizationId);
    const colleague = `test-${randomUUID()}`;
    const email = `${colleague}@example.com`;
    await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, 'A', $2)`, [colleague, email]);
    await db.query(`INSERT INTO "member" ("id", "organizationId", "userId") VALUES ($1, $2, $1)`, [
        colleague,
        organizationId,
    ]);
    const { id } = await mine.projects.create({ name: "Quay", client: "", memberIds: [colleague, member] });
    const emails = async () => (await mine.projects.get({ id })).people.map((person) => person.email);
    assert.deepEqual(await emails(), [`${member}@example.com`, email]);
    await db.query(`DELETE FROM "member" WHERE "id" = $1`, [colleague]);
    assert.deepEqual(await emails(), [`${member}@example.com`]);
    await db.query(`DELETE FROM "user" WHERE "id" = $1`, [colleague]);
});

test("pages follow each other without gaps, and search and status narrow them", { skip }, async () => {
    const mine = caller(member, organizationId);
    await db.query(
        `INSERT INTO "project" ("organizationId", "name", "client")
         SELECT $1, 'Bulk ' || n, '' FROM generate_series(1, 30) n`,
        [organizationId],
    );
    const first = await mine.projects.list({ search: "bulk" });
    assert.equal(first.entries.length, PAGE);
    const second = await mine.projects.list({ search: "bulk", cursor: first.next });
    assert.equal(second.next, null);
    const names = [...first.entries, ...second.entries].map(({ name }) => name);
    assert.equal(new Set(names).size, 30);
    assert.equal(first.counts.notStarted, 30);

    const ready = await mine.projects.list({ status: "complete" });
    assert.deepEqual(
        ready.entries.map(({ status }) => status),
        ["complete"],
    );
});

test("production shows no samples", { skip }, async () => {
    const before = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
        const theirs = caller(outsider, otherId);
        assert.deepEqual((await theirs.projects.list({})).entries, []);
        assert.deepEqual(await theirs.projects.recent(), []);
        assert.deepEqual(await theirs.documents.recent(), []);
        const overview = await theirs.overview.get();
        assert.equal(overview.health, null);
        assert.deepEqual(overview.issues, []);
    } finally {
        if (before === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = before;
    }
});
