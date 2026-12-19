import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { appRouter, createCallerFactory, createDataSource } from "../dist/index.js";
import { libraryFor } from "../dist/library.js";
import { resumeReading } from "../dist/reading.js";
import { setDemo } from "./demo.mjs";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db;
const [amina, yanis, outsider] = ["a", "y", "o"].map((name) => `test-${name}-${randomUUID()}`);
const [organizationId, otherId] = [randomUUID(), randomUUID()];

const files = new Map();
const removed = [];
const storage = {
    size: async (key) => files.get(key)?.length ?? null,
    get: async (key) => files.get(key),
    downloadUrl: async (key, _, as) => `http://storage.test/${key}?as=${as.mime}`,
    remove: async (key) => void removed.push(key),
};

let readFile;
const agent = { configured: () => true, readFile: (...args) => readFile(...args) };
const reads = async ({ bytes, locale }) => ({
    markdown: `## Read\n\n${Buffer.from(bytes)}`,
    summary: `A summary in ${locale}.`,
});

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    for (const id of [organizationId, otherId])
        await db.query(`INSERT INTO "organization" ("id", "name", "slug") VALUES ($1, 'O', $1)`, [id]);
    for (const [user, organization, role] of [
        [amina, organizationId, "admin"],
        [yanis, organizationId, "member"],
        [outsider, otherId, "admin"],
    ]) {
        await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, $1, $2)`, [
            user,
            `${user}@example.com`,
        ]);
        await db.query(
            `INSERT INTO "member" ("id", "organizationId", "userId", "role") VALUES ($1, $2, $3, $4)`,
            [randomUUID(), organization, user, role],
        );
    }
});

beforeEach(async () => {
    readFile = reads;
    if (skip) return;
    await db.query(`DELETE FROM "source" WHERE "organizationId" = ANY($1)`, [[organizationId, otherId]]);
});

after(async () => {
    if (skip) return;
    await db.query(`DELETE FROM "organization" WHERE "id" = ANY($1)`, [[organizationId, otherId]]);
    await db.query(`DELETE FROM "user" WHERE "id" = ANY($1)`, [[amina, yanis, outsider]]);
    await db.destroy();
});

const caller = (id, activeOrganizationId = organizationId) =>
    createCallerFactory(appRouter)({
        db,
        session: { user: { id, email: `${id}@example.com`, name: id }, activeOrganizationId },
        storage,
        agent,
    });

/** A file as the browser leaves it in storage before it is added. */
function uploaded(userId, name = "Rules.pdf", text = "Generators start in ten seconds.") {
    const key = `users/${userId}/${randomUUID()}/${name}`;
    files.set(key, Buffer.from(text));
    return { key, name };
}

async function settled(api, id) {
    for (let tries = 0; tries < 100; tries++) {
        const source = await api.knowledge.source({ id });
        if (source.status !== "reading") return source;
        await wait(20);
    }
    throw new Error("still reading");
}

const actions = async () =>
    (await caller(amina).logs.list({ area: "knowledge" })).entries.map(({ action, subject }) => [
        action,
        subject,
    ]);

test("a file is read after it is added, found by what it says, and opened", { skip }, async () => {
    const api = caller(yanis);
    const file = uploaded(yanis);
    const { id } = await api.knowledge.addFile({ file, locale: "en" });
    const source = await settled(api, id);
    assert.deepEqual([source.status, source.title, source.summary], ["ready", "Rules", "A summary in en."]);
    assert.match(source.markdown, /Generators start/);
    assert.deepEqual([source.canChange, source.stored, source.projects], [true, true, []]);
    assert.equal(source.file.mime, "application/pdf");
    assert.ok(!("key" in source));

    const { company } = await caller(amina).knowledge.search({ query: "generat", locale: "en" });
    assert.deepEqual(
        company.map(({ item, section }) => [item.id, section]),
        [[id, "Read"]],
    );
    assert.match(company[0].excerpt, /Generators/);
    assert.match((await caller(amina).knowledge.file({ id })).url, /Rules\.pdf\?as=application\/pdf$/);
    assert.deepEqual((await actions())[0], ["knowledge.added", "Rules"]);
});

test("only the caller's own stored files, of a type and size that can be read", { skip }, async () => {
    const { knowledge } = caller(yanis);
    const add = (file) => knowledge.addFile({ file, locale: "en" });
    await assert.rejects(add(uploaded(amina)), { code: "NOT_FOUND" });
    const climbing = { key: `users/${yanis}/../${amina}/a.pdf`, name: "a.pdf" };
    files.set(climbing.key, Buffer.from("x"));
    await assert.rejects(add(climbing), { code: "NOT_FOUND" });
    await assert.rejects(add({ key: `users/${yanis}/gone/a.pdf`, name: "a.pdf" }), { code: "NOT_FOUND" });
    await assert.rejects(add(uploaded(yanis, "page.html")), { code: "BAD_REQUEST" });
    const heavy = uploaded(yanis);
    files.set(heavy.key, { length: 25_000_001 });
    await assert.rejects(add(heavy), { code: "PAYLOAD_TOO_LARGE" });
    assert.deepEqual((await knowledge.sources({})).entries, []);
});

test("another workspace never sees a source, by id, in its lists or in a search", { skip }, async () => {
    const { id } = await caller(amina).knowledge.addNote({ title: "Generators", markdown: "Ten seconds." });
    const { knowledge } = caller(outsider, otherId);
    const hidden = { code: "NOT_FOUND" };
    await assert.rejects(knowledge.source({ id }), hidden);
    await assert.rejects(knowledge.file({ id }), hidden);
    await assert.rejects(knowledge.update({ id, title: "Mine" }), hidden);
    await assert.rejects(knowledge.remove({ id }), hidden);
    await assert.rejects(knowledge.readAgain({ id, locale: "en" }), hidden);
    assert.deepEqual((await knowledge.sources({})).entries, []);
    assert.deepEqual((await knowledge.search({ query: "generators", locale: "en" })).company, []);
    assert.equal(
        (await caller(amina).knowledge.search({ query: "generators", locale: "en" })).company.length,
        1,
    );

    const library = libraryFor(db, { organizationId: otherId, projectId: randomUUID(), locale: "en" });
    assert.equal(await library.read(`knowledge:company/${id}`), null);
    assert.ok((await library.search("generators")).every(({ origin }) => origin === "ouvrage"));
});

test("the lists come in pages that neither repeat nor skip", { skip }, async () => {
    const { knowledge } = caller(yanis);
    await db.query(
        `INSERT INTO "source" ("organizationId", "createdById", "title", "status", "markdown", "createdAt")
         SELECT $1, $2, 'Note ' || n, 'ready', 'x', now() - (n / 3) * interval '1 second'
         FROM generate_series(1, 70) n`,
        [organizationId, yanis],
    );
    const walk = async (page) => {
        const seen = [];
        const sizes = [];
        for (let cursor = null; ;) {
            const { entries, next, total } = await page(cursor);
            seen.push(...entries.map(({ id }) => id));
            sizes.push(entries.length);
            if (next === null) return { seen, sizes, total };
            cursor = next;
        }
    };
    const own = await walk((cursor) => knowledge.sources({ cursor }));
    assert.deepEqual(own.sizes, [30, 30, 10]);
    assert.equal(new Set(own.seen).size, 70);
    assert.equal(own.total, 70);

    const built = await walk((cursor) => knowledge.entries({ locale: "fr", cursor }));
    assert.equal(built.sizes[0], 30);
    assert.equal(new Set(built.seen).size, built.total);
    const { entries, counts, total } = await knowledge.entries({ locale: "fr", area: "craft" });
    assert.ok(entries.every(({ area }) => area === "craft"));
    assert.equal(total, built.total);
    assert.equal(counts.craft, built.seen.filter((id) => id.startsWith("craft/")).length);
});

test("a project is only a tag: everything is in one place, found from any project", { skip }, async () => {
    const api = caller(yanis);
    const [fleet, port] = await Promise.all(
        ["Fleet", "Port"].map((name) => api.projects.create({ name, client: "" })),
    );
    const tagOf = ({ id }, name) => ({ id, name });
    const note = { title: "Site visit", markdown: "The zirconium gate is closed at night." };
    const { id } = await caller(amina).knowledge.addNote({ ...note, projectIds: [fleet.id] });
    const shared = await api.knowledge.addNote({
        title: "Shared",
        markdown: "Every zirconium gate is painted.",
    });

    const { entries } = await api.knowledge.sources({});
    assert.deepEqual(
        entries.map(({ title, projects }) => [title, projects]),
        [
            ["Shared", []],
            ["Site visit", [tagOf(fleet, "Fleet")]],
        ],
    );
    const ofPort = () => api.knowledge.sources({ projectId: port.id });
    assert.deepEqual(await ofPort(), { entries: [], next: null, total: 0, project: tagOf(port, "Port") });
    assert.equal((await api.knowledge.ofProject({ projectId: fleet.id })).others, 1);

    // Anyone may tag, not only who added it; and with several projects.
    await api.knowledge.tag({ id, projectIds: [fleet.id, port.id, port.id] });
    assert.deepEqual((await api.knowledge.source({ id })).projects, [
        tagOf(fleet, "Fleet"),
        tagOf(port, "Port"),
    ]);
    assert.equal((await ofPort()).total, 1);
    assert.equal((await api.knowledge.ofProject({ projectId: fleet.id })).sources.length, 1);
    await api.knowledge.tag({ id, projectIds: [port.id] });
    assert.equal((await api.knowledge.ofProject({ projectId: fleet.id })).sources.length, 0);

    const libraryOf = (projectId) => libraryFor(db, { organizationId, projectId, locale: "en" });
    const href = `knowledge:company/${id}`;
    const own = async (projectId, query) =>
        (await libraryOf(projectId).search(query))
            .filter(({ origin }) => origin === "company")
            .map((item) => item.href);
    assert.equal((await own(port.id, "zirconium gate"))[0], href);
    assert.deepEqual(
        (await own(fleet.id, "zirconium gate")).toSorted(),
        [href, `knowledge:company/${shared.id}`].toSorted(),
    );
    assert.ok(await libraryOf(fleet.id).read(href));

    // What is indexed once is indexed again as soon as a source or a document changes.
    await api.knowledge.addNote({ title: "Late", markdown: "The zirconium hinges squeak." });
    assert.ok((await own(port.id, "zirconium hinges")).length >= 1);
    const [written] = await db.query(
        `INSERT INTO "document" ("projectId", "title", "kind", "markdown")
         VALUES ($1, 'Gates', 'cdc', E'# Gates\\n\\n## Hinges\\n\\nEach molybdenum hinge is oiled.') RETURNING "id"`,
        [port.id],
    );
    const origins = async (projectId, except) =>
        (await libraryFor(db, { organizationId, projectId, locale: "en", except }).search("molybdenum hinge"))
            .filter(({ title }) => title === "Gates")
            .map(({ origin }) => origin);
    assert.deepEqual(await origins(port.id), ["project"]);
    assert.deepEqual(await origins(fleet.id), ["workspace"]);
    assert.deepEqual(await origins(port.id, written.id), [], "not the document at hand");

    const unknown = [randomUUID()];
    await assert.rejects(api.knowledge.addNote({ ...note, projectIds: unknown }), { code: "NOT_FOUND" });
    await assert.rejects(api.knowledge.tag({ id, projectIds: unknown }), { code: "NOT_FOUND" });
    await assert.rejects(caller(outsider, otherId).knowledge.tag({ id, projectIds: [] }), {
        code: "NOT_FOUND",
    });
});

test("who added something and admins change it; the stored file goes with it", { skip }, async () => {
    const [admin, member] = [caller(amina), caller(yanis)];
    const { id } = await admin.knowledge.addNote({ title: "Words", markdown: "Old." });
    await assert.rejects(member.knowledge.remove({ id }), { code: "FORBIDDEN" });
    await assert.rejects(member.knowledge.update({ id, title: "Mine" }), { code: "FORBIDDEN" });
    assert.equal((await member.knowledge.source({ id })).canChange, false);
    await admin.knowledge.update({ id, title: "Words we use", markdown: "New." });
    assert.equal((await member.knowledge.source({ id })).markdown, "New.");
    assert.equal((await member.knowledge.search({ query: "new", locale: "en" })).company.length, 1);

    const file = uploaded(yanis);
    const added = await member.knowledge.addFile({ file, locale: "en" });
    await settled(member, added.id);
    await assert.rejects(member.knowledge.update({ id: added.id, title: "Rules", markdown: "x" }), {
        code: "BAD_REQUEST",
    });
    await admin.knowledge.remove({ id: added.id });
    assert.equal(removed.at(-1), file.key);
    await assert.rejects(member.knowledge.source({ id: added.id }), { code: "NOT_FOUND" });
    assert.deepEqual((await actions()).slice(0, 4), [
        ["knowledge.removed", "Rules"],
        ["knowledge.added", "Rules"],
        ["knowledge.edited", "Words we use"],
        ["knowledge.added", "Words"],
    ]);
});

test("a file that couldn't be read says so, and can be read again", { skip }, async () => {
    const api = caller(yanis);
    readFile = async () => {
        throw new Error("down");
    };
    const { id } = await api.knowledge.addFile({ file: uploaded(yanis), locale: "fr" });
    assert.equal((await settled(api, id)).status, "failed");
    readFile = async () => ({ markdown: "With a \0 in it", summary: "" });
    await caller(amina).knowledge.readAgain({ id, locale: "fr" });
    const source = await settled(api, id);
    assert.deepEqual([source.status, source.markdown], ["ready", "With a  in it"]);
});

test("a reading cut off is taken up once, by one process", { skip }, async () => {
    const api = caller(yanis);
    const cut = async (silentSeconds, ageSeconds = silentSeconds) => {
        const { key, name } = uploaded(yanis);
        const [{ id }] = await db.query(
            `INSERT INTO "source" ("organizationId", "createdById", "title", "key", "fileName", "mime",
                                   "size", "status", "updatedAt", "createdAt")
             VALUES ($1, $2, 'Cut', $3, $4, 'application/pdf', 5, 'reading',
                     now() - $5 * interval '1 second', now() - $6 * interval '1 second') RETURNING "id"`,
            [organizationId, yanis, key, name, silentSeconds, ageSeconds],
        );
        return id;
    };
    const [silent, alive, hopeless] = [await cut(600), await cut(20), await cut(600, 9000)];
    let calls = 0;
    readFile = async (input) => {
        calls++;
        await wait(50);
        return reads(input);
    };
    const ctx = { db, agent, storage };
    await Promise.all([resumeReading(ctx), resumeReading(ctx)]);
    assert.equal(calls, 1);
    const statusOf = async (id) => (await api.knowledge.source({ id })).status;
    assert.deepEqual(await Promise.all([silent, alive, hopeless].map(statusOf)), [
        "ready",
        "reading",
        "failed",
    ]);
});

test("a demo stores files without reading them, takes notes, and shows samples", { skip }, async () => {
    const api = caller(yanis);
    await setDemo(db, organizationId);
    try {
        readFile = async () => assert.fail("the model was called");
        const { id } = await api.knowledge.addFile({ file: uploaded(yanis, "Offer.pdf"), locale: "en" });
        assert.equal((await api.knowledge.source({ id })).status, "unread");
        await assert.rejects(api.knowledge.readAgain({ id, locale: "en" }), { code: "PRECONDITION_FAILED" });
        await api.knowledge.addNote({ title: "Mine", markdown: "Zirconium." });

        const sources = (await api.knowledge.sources({})).entries;
        const sample = sources.find((source) => source.id === "sample-purchasing");
        assert.ok(sample && !sample.canChange && !("markdown" in sample));
        assert.equal((await api.knowledge.source({ id: sample.id })).stored, false);
        await assert.rejects(api.knowledge.remove({ id: sample.id }), { code: "NOT_FOUND" });
        const found = async (query) =>
            (await api.knowledge.search({ query, locale: "en" })).company.map(({ item }) => item.title);
        assert.deepEqual(await found("zirconium"), ["Mine"]);
        assert.equal((await found("offer.pdf"))[0], "Offer", "an unread file is found by its name");
        assert.ok((await found("committee")).includes(sample.title));
        assert.equal((await api.knowledge.ofProject({ projectId: "kora" })).sources.length, 1);

        await setDemo(db, organizationId, false);
        assert.ok(
            (await api.knowledge.sources({})).entries.every((source) => !source.id.startsWith("sample-")),
        );
        await assert.rejects(api.knowledge.source({ id: sample.id }), { code: "NOT_FOUND" });
        readFile = reads;
        await api.knowledge.readAgain({ id, locale: "en" });
        assert.equal((await settled(api, id)).status, "ready");
    } finally {
        await setDemo(db, organizationId, false);
    }
});
