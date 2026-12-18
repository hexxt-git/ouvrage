import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { appRouter, createCallerFactory, createDataSource } from "../dist/index.js";
import { setDemo } from "./demo.mjs";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";
const PAGE = 24;
const SAMPLES = 5;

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
        await setDemo(db, organization);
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
        agent: { configured: () => true },
    });

test("a created project is stored, logged, and first in its own workspace only", { skip }, async () => {
    const mine = caller(member, organizationId);
    const { id } = await mine.projects.create({
        name: "  Port of Oran ",
        client: "Port",
        brief: "A new quay.",
        memberIds: [outsider],
    });
    const { entries, total, counts } = await mine.projects.list({});
    assert.equal(entries[0].id, id);
    assert.equal(entries[0].name, "Port of Oran");
    assert.deepEqual(entries[0].people, [{ name: "T", email: `${member}@example.com` }]);
    assert.equal(total, SAMPLES + 1);
    assert.equal(counts.notStarted, 2);
    assert.equal((await mine.projects.recent())[0].id, id);
    const [entry] = (await mine.logs.list({ module: "project" })).entries;
    assert.deepEqual([entry.action, entry.subject], ["project.created", "Port of Oran"]);

    const { name, brief, status, documents } = await mine.projects.get({ id });
    assert.deepEqual(
        { name, brief, status },
        { name: "Port of Oran", brief: "A new quay.", status: "notStarted" },
    );
    assert.deepEqual(documents, []);
    const sample = await mine.projects.get({ id: "atlas" });
    assert.equal(sample.name, "Atlas Digital Bank");
    for (const { list, person } of sample.tasks)
        assert.equal(person.email === `${member}@example.com`, list === "mine");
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

    const running = await mine.projects.list({ running: true });
    assert.ok(running.entries.length && running.entries.every(({ status }) => status !== "complete"));
    const ready = await mine.projects.list({ status: "complete" });
    assert.deepEqual(
        ready.entries.map(({ status }) => status),
        ["complete"],
    );
});

test("an archived project leaves every list, can only be read, and comes back", { skip }, async () => {
    const mine = caller(member, organizationId);
    const { id } = await mine.projects.create({ name: "Old quay", client: "" });
    const [{ id: documentId }] = await db.query(
        `INSERT INTO "document" ("projectId", "title", "kind", "markdown", "updatedById", "updatedAt")
         VALUES ($1, 'Old quay walls', 'cdc', 'The wall.', $2, now()) RETURNING "id"`,
        [id, member],
    );
    const names = async (input = {}) =>
        (await mine.projects.list({ search: "Old quay", ...input })).entries.map(({ name }) => name);
    const documents = async () => (await mine.documents.recent()).map((document) => document.id);
    assert.ok((await documents()).includes(documentId));

    await mine.projects.archive({ id, archived: true });
    await mine.projects.archive({ id, archived: true });
    assert.deepEqual(await names(), []);
    assert.deepEqual(await names({ archived: true }), ["Old quay"]);
    const { archived, counts } = await mine.projects.list({ search: "Old quay" });
    assert.deepEqual([archived, counts.inProgress], [1, 0]);
    assert.ok(!(await mine.projects.recent()).some((project) => project.id === id));
    assert.ok(!(await documents()).includes(documentId));
    assert.ok((await mine.projects.get({ id })).archivedAt instanceof Date);

    const opened = await mine.documents.get({ id: documentId });
    assert.equal(opened.archived, true);
    const locked = { code: "PRECONDITION_FAILED" };
    const save = { id: documentId, markdown: "Changed.", revision: opened.revision };
    await assert.rejects(mine.documents.save(save), locked);
    await assert.rejects(mine.documents.setStatus({ id: documentId, status: "review" }), locked);
    await assert.rejects(mine.interviews.get({ projectId: id, locale: "en" }), { code: "CONFLICT" });

    await mine.projects.archive({ id, archived: false });
    assert.deepEqual(await names(), ["Old quay"]);
    assert.equal((await mine.documents.save(save)).saved, true);
    const { entries } = await mine.logs.list({ module: "project", search: "Old quay" });
    assert.deepEqual(
        entries.map(({ action }) => action),
        ["project.restored", "project.archived", "project.created"],
    );

    await assert.rejects(caller(outsider, otherId).projects.archive({ id, archived: true }), {
        code: "NOT_FOUND",
    });
});

test("a demo workspace can archive a sample, for itself only", { skip }, async () => {
    const mine = caller(member, organizationId);
    await mine.projects.archive({ id: "kora", archived: true });
    assert.deepEqual(
        (await mine.projects.list({ archived: true })).entries.map(({ id }) => id),
        ["kora"],
    );
    assert.ok((await mine.overview.get()).issues.every(({ project }) => project.id !== "kora"));
    await assert.rejects(mine.documents.save({ id: "kora-oran", markdown: "x", revision: 1 }), {
        code: "PRECONDITION_FAILED",
    });
    assert.equal((await caller(outsider, otherId).projects.list({ archived: true })).entries.length, 0);
    await mine.projects.archive({ id: "kora", archived: false });
    assert.equal((await mine.projects.list({ archived: true })).entries.length, 0);
});

const join = async (organization, role = "member") => {
    const id = `test-${randomUUID()}`;
    await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, $2, $3)`, [
        id,
        `Z ${id}`,
        `${id}@example.com`,
    ]);
    await db.query(
        `INSERT INTO "member" ("id", "organizationId", "userId", "role") VALUES ($1, $2, $1, $3)`,
        [id, organization, role],
    );
    return id;
};

test("a project's details and people change, and each change is logged once", { skip }, async () => {
    const mine = caller(member, organizationId);
    const colleague = await join(organizationId);
    const [email, own] = [`${colleague}@example.com`, `${member}@example.com`];
    const { id } = await mine.projects.create({ name: "Dam", client: "" });
    const change = { id, name: " Dam wall ", client: "Water agency", brief: "Raise it by 4 m." };
    await mine.projects.update(change);
    await mine.projects.update(change);
    const { name, client, brief } = await mine.projects.get({ id });
    assert.deepEqual([name, client, brief], ["Dam wall", "Water agency", "Raise it by 4 m."]);
    await assert.rejects(mine.projects.update({ ...change, name: " " }), { code: "BAD_REQUEST" });

    const emails = async () => (await mine.projects.get({ id })).people.map((person) => person.email);
    await mine.projects.setPeople({ id, add: [email, `${outsider}@example.com`], remove: [] });
    assert.deepEqual(await emails(), [own, email]);
    await mine.projects.setPeople({ id, add: [email], remove: [] });
    await caller(colleague, organizationId).projects.setPeople({ id, add: [], remove: [own] });
    assert.deepEqual(await emails(), [email]);

    const { entries } = await mine.logs.list({ module: "project", search: "Dam wall" });
    assert.deepEqual(
        entries.map(({ action }) => action),
        ["project.peopleChanged", "project.peopleChanged", "project.edited"],
    );
    const theirs = caller(outsider, otherId).projects;
    await assert.rejects(theirs.update(change), { code: "NOT_FOUND" });
    await assert.rejects(theirs.setPeople({ id, add: [], remove: [email] }), { code: "NOT_FOUND" });
    await mine.projects.archive({ id, archived: true });
    await assert.rejects(mine.projects.update(change), { code: "PRECONDITION_FAILED" });
    await assert.rejects(mine.projects.setPeople({ id, add: [], remove: [email] }), {
        code: "PRECONDITION_FAILED",
    });
});

test("only its creator or an admin deletes a project, and nothing of it is left", { skip }, async () => {
    const [mine, colleague, admin] = [
        caller(member, organizationId),
        caller(await join(organizationId), organizationId),
        caller(await join(organizationId, "admin"), organizationId),
    ];
    const { id } = await mine.projects.create({ name: "Short lived", client: "" });
    const [{ id: documentId }] = await db.query(
        `INSERT INTO "document" ("projectId", "title", "kind", "markdown") VALUES ($1, 'Gone', 'cdc', 'x') RETURNING "id"`,
        [id],
    );
    const note = await mine.knowledge.addNote({ title: "Kept", markdown: "Stays.", projectIds: [id] });
    assert.equal((await mine.projects.get({ id })).canRemove, true);
    assert.equal((await colleague.projects.get({ id })).canRemove, false);
    await assert.rejects(colleague.projects.remove({ id }), { code: "FORBIDDEN" });
    await assert.rejects(colleague.documents.remove({ id: documentId }), { code: "FORBIDDEN" });
    await assert.rejects(caller(outsider, otherId).projects.remove({ id }), { code: "NOT_FOUND" });

    await admin.projects.remove({ id });
    await assert.rejects(mine.projects.get({ id }), { code: "NOT_FOUND" });
    await assert.rejects(mine.documents.get({ id: documentId }), { code: "NOT_FOUND" });
    const [{ projectIds }] = await db.query(`SELECT "projectIds" FROM "source" WHERE "id" = $1`, [note.id]);
    assert.deepEqual(projectIds, []);
    const [entry] = (await mine.logs.list({ module: "project", search: "Short lived" })).entries;
    assert.equal(entry.action, "project.removed");
    await assert.rejects(mine.projects.remove({ id: "kora" }), { code: "NOT_FOUND" });
});

test("a document is renamed until it is approved, and can be deleted", { skip }, async () => {
    const mine = caller(member, organizationId);
    const { id: projectId } = await mine.projects.create({ name: "Titles", client: "" });
    const [{ id }] = await db.query(
        `INSERT INTO "document" ("projectId", "title", "kind", "markdown") VALUES ($1, 'Draft 1', 'cdc', 'x') RETURNING "id"`,
        [projectId],
    );
    await mine.documents.rename({ id, title: "Quay specification" });
    assert.equal((await mine.documents.get({ id })).title, "Quay specification");
    await mine.documents.setStatus({ id, status: "approved" });
    await assert.rejects(mine.documents.rename({ id, title: "Later" }), { code: "PRECONDITION_FAILED" });
    await mine.documents.remove({ id });
    await assert.rejects(mine.documents.get({ id }), { code: "NOT_FOUND" });
    const { entries } = await mine.logs.list({ module: "document", search: "Quay specification" });
    assert.deepEqual(
        entries.map(({ action }) => action),
        ["document.removed", "document.approved", "document.renamed"],
    );
});

test(
    "a demo workspace changes a sample's details, people and titles, for itself only",
    { skip },
    async () => {
        const mine = caller(member, organizationId);
        const [first] = (await mine.projects.get({ id: "kora" })).people;
        await mine.projects.update({
            id: "kora",
            name: "Kora clinics",
            client: "Kora",
            brief: "Four sites.",
        });
        await mine.projects.setPeople({ id: "kora", add: [`${member}@example.com`], remove: [first.email] });
        const changed = await mine.projects.get({ id: "kora" });
        assert.equal(changed.name, "Kora clinics");
        const emails = changed.people.map((person) => person.email);
        assert.ok(emails.includes(`${member}@example.com`) && !emails.includes(first.email));
        const draft = changed.documents.find(({ status }) => status !== "approved");
        await mine.documents.rename({ id: draft.id, title: "Renamed" });
        const after = await mine.projects.get({ id: "kora" });
        assert.ok(after.documents.some(({ id, title }) => id === draft.id && title === "Renamed"));
        assert.equal(
            (await caller(outsider, otherId).projects.get({ id: "kora" })).name,
            "Kora Hospital Network",
        );
    },
);

test("every document is listed in pages, searched by title or project, and sorted", { skip }, async () => {
    await setDemo(db, organizationId, false);
    const mine = caller(member, organizationId);
    const colleague = caller(await join(organizationId), organizationId);
    const { id } = await mine.projects.create({ name: "Listing", client: "" });
    await db.query(
        `INSERT INTO "document" ("projectId", "title", "kind", "status", "markdown", "updatedAt")
         SELECT $1, 'Doc ' || lpad(n::text, 2, '0'), CASE WHEN n % 2 = 0 THEN 'prd' ELSE 'cdc' END,
                CASE WHEN n = 1 THEN 'approved' ELSE 'draft' END, 'The word.', now() - n * interval '1 hour'
         FROM generate_series(1, 45) n`,
        [id],
    );
    const list = { search: "listing" };
    const first = await mine.documents.list(list);
    const second = await mine.documents.list({ ...list, cursor: first.next });
    assert.deepEqual([first.entries.length, second.entries.length, second.next], [40, 5, null]);
    assert.equal(new Set([...first.entries, ...second.entries].map((item) => item.id)).size, 45);
    assert.deepEqual([first.total, first.entries[0].title], [45, "Doc 01"]);
    const titles = async (input) =>
        (await mine.documents.list({ ...list, ...input })).entries.map(({ title }) => title);
    assert.equal((await titles({ sort: "title", order: "desc" }))[0], "Doc 45");
    assert.equal((await titles({ sort: "status", order: "desc" }))[0], "Doc 01");
    assert.deepEqual(await titles({ status: "approved" }), ["Doc 01"]);
    assert.equal((await mine.documents.list({ ...list, kind: "prd" })).total, 22);

    const [last] = second.entries;
    await db.query(
        `INSERT INTO "document_issue" ("documentId", "category", "quote", "section", "summary", "explanation")
         VALUES ($1, 'ambiguity', 'word', 'x', 's', 'e')`,
        [last.id],
    );
    const [troubled] = (await mine.documents.list({ ...list, sort: "issues" })).entries;
    assert.deepEqual([troubled.id, troubled.issues, troubled.canRemove], [last.id, 1, true]);
    assert.equal((await colleague.documents.list(list)).entries[0].canRemove, false);
    assert.equal((await caller(outsider, otherId).documents.list({ search: "Doc 0" })).total, 0);
    await mine.projects.archive({ id, archived: true });
    assert.equal((await mine.documents.list(list)).total, 0);
    await setDemo(db, organizationId);
    assert.equal((await mine.documents.list({ search: "kora" })).total, 4);
});

test("a workspace that isn't a demo shows no samples", { skip }, async () => {
    await setDemo(db, otherId, false);
    const theirs = caller(outsider, otherId);
    assert.deepEqual((await theirs.projects.list({})).entries, []);
    assert.deepEqual(await theirs.projects.recent(), []);
    await assert.rejects(theirs.projects.get({ id: "atlas" }), { code: "NOT_FOUND" });
    assert.deepEqual(await theirs.documents.recent(), []);
    const overview = await theirs.overview.get();
    assert.equal(overview.health, null);
    assert.deepEqual(overview.issues, []);
});
