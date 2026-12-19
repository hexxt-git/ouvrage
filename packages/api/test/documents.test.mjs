import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { appRouter, createCallerFactory, createDataSource } from "../dist/index.js";
import { setDemo } from "./demo.mjs";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db;
const [amina, yanis, outsider] = ["a", "y", "o"].map((name) => `test-${name}-${randomUUID()}`);
const [organizationId, otherId] = [randomUUID(), randomUUID()];
const HOUR = 3_600_000;

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    for (const id of [organizationId, otherId]) {
        await db.query(`INSERT INTO "organization" ("id", "name", "slug") VALUES ($1, 'O', $1)`, [id]);
        await setDemo(db, id);
    }
    for (const [user, organization] of [
        [amina, organizationId],
        [yanis, organizationId],
        [outsider, otherId],
    ]) {
        await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, $1, $2)`, [
            user,
            `${user}@example.com`,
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
    await db.query(`DELETE FROM "user" WHERE "id" = ANY($1)`, [[amina, yanis, outsider]]);
    await db.destroy();
});

const caller = (id, activeOrganizationId = organizationId, assist, storage = {}) =>
    createCallerFactory(appRouter)({
        db,
        session: { user: { id, email: `${id}@example.com`, name: id }, activeOrganizationId },
        storage,
        agent: {
            configured: () => true,
            assist: async (...given) => ({
                asked: [],
                settled: [],
                issues: { found: [], cleared: [] },
                ...(await assist(...given)),
            }),
        },
    });

/** A new project with one document, written through the interview. */
async function written() {
    const api = caller(amina);
    const { id: projectId } = await api.projects.create({ name: "Fleet", client: "" });
    const { question } = await api.interviews.get({ projectId, locale: "en" });
    await api.interviews.answer({
        projectId,
        locale: "en",
        questionId: question.id,
        answer: { text: "9", value: "9" },
    });
    await api.interviews.skip({ projectId, questionId: "way" });
    await api.interviews.skip({ projectId, questionId: "choose" });
    const { id, title } = await api.interviews.finish({ projectId });
    return { api, projectId, id, title };
}

/** As if everything in the document had happened this much earlier. */
async function age(id, hours) {
    await db.query(
        `UPDATE "document" SET "updatedAt" = "updatedAt" - $2 * interval '1 hour',
             "pendingSince" = "pendingSince" - $2 * interval '1 hour' WHERE "id" = $1`,
        [id, hours],
    );
    await db.query(
        `UPDATE "document_version" SET "savedAt" = "savedAt" - $2 * interval '1 hour' WHERE "documentId" = $1`,
        [id, hours],
    );
}

const actions = async () =>
    (await caller(amina).logs.list({ area: "document" })).entries.map(({ action }) => action);

test("a finished interview is a stored document of its project", { skip }, async () => {
    const { api, projectId, id, title } = await written();
    const document = await api.documents.get({ id });
    assert.ok(document.markdown.startsWith(`# ${title}`));
    assert.deepEqual(document.project, { id: projectId, name: "Fleet", client: "" });
    assert.deepEqual(document.details, {});
    assert.equal(document.versions.length, 1);
    assert.equal(document.versions[0].people[0].email, `${amina}@example.com`);
    const project = await api.projects.get({ id: projectId });
    assert.deepEqual([project.documents[0].id, project.status], [id, "inProgress"]);
    assert.ok(project.documents[0].updatedAt instanceof Date);
    assert.equal((await api.documents.recent())[0].id, id);
    assert.equal((await actions())[0], "document.created");

    await assert.rejects(caller(outsider, otherId).documents.get({ id }), { code: "NOT_FOUND" });
    await assert.rejects(caller(outsider, otherId).documents.save({ id, markdown: "x", revision: 1 }), {
        code: "NOT_FOUND",
    });
});

test("a version is kept after a rest, and after a day without one", { skip }, async () => {
    const { api, id } = await written();
    const colleague = caller(yanis);
    const save = async (who, markdown) => {
        const { revision } = await who.documents.get({ id });
        return who.documents.save({ id, markdown, revision });
    };
    const versions = async () => (await api.documents.get({ id })).versions;

    await save(api, "one");
    await save(colleague, "two");
    assert.equal((await versions()).length, 1);

    await age(id, 2);
    await save(api, "three");
    assert.equal((await versions()).length, 1, "two hours is no rest");

    await age(id, 3.1);
    const rested = Date.now();
    await save(colleague, "four");
    const [latest, first, ...rest] = await versions();
    assert.equal(rest.length, 0);
    assert.equal(latest.markdown, "three");
    assert.ok(rested - latest.savedAt > 3 * HOUR, "dated from when it was left, not from when it was kept");
    assert.deepEqual(
        latest.people.map(({ name }) => name),
        [amina, yanis],
    );
    assert.ok(first.savedAt);

    for (let hours = 0; hours < 24; hours += 2) {
        await age(id, 2);
        await save(colleague, `busy ${hours}`);
    }
    const kept = await versions();
    assert.equal(kept.length, 3);
    assert.equal(kept.filter(({ markdown }) => markdown.startsWith("busy")).length, 1);
    assert.equal((await actions()).filter((action) => action === "document.edited").length, 4);
});

test("a save from an older text changes nothing and answers with the newer one", { skip }, async () => {
    const { api, id } = await written();
    const { revision } = await api.documents.get({ id });
    assert.equal((await api.documents.save({ id, markdown: "mine", revision })).saved, true);
    const late = await caller(yanis).documents.save({ id, markdown: "late", revision });
    assert.deepEqual([late.saved, late.markdown, late.revision], [false, "mine", revision + 1]);
    const merged = await caller(yanis).documents.save({ id, markdown: "both", revision: late.revision });
    assert.equal(merged.saved, true);
    assert.equal((await api.documents.get({ id })).markdown, "both");
});

test("restoring keeps what it replaces; an approved text is locked until reopened", { skip }, async () => {
    const { api, projectId, id } = await written();
    const { versions, revision, markdown } = await api.documents.get({ id });
    await api.documents.save({ id, markdown: "worse", revision });
    const restored = await api.documents.restore({ id, versionId: versions[0].id });
    assert.equal(restored.markdown, markdown);
    assert.equal(restored.versions[0].markdown, "worse");

    for (const status of ["review", "approved"]) await api.documents.setStatus({ id, status });
    assert.equal((await api.projects.get({ id: projectId })).status, "complete");
    const { counts } = await api.projects.list({ search: "fleet", status: "complete" });
    assert.equal(counts.complete, 1);
    const locked = { code: "PRECONDITION_FAILED" };
    await assert.rejects(api.documents.save({ id, markdown: "x", revision: restored.revision }), locked);
    await assert.rejects(api.documents.restore({ id, versionId: versions[0].id }), locked);
    await api.documents.setStatus({ id, status: "draft" });
    assert.deepEqual((await actions()).slice(0, 4), [
        "document.reopened",
        "document.approved",
        "document.submitted",
        "document.restored",
    ]);
});

test("the assistant's answer is streamed and kept, with what became of its edits", { skip }, async () => {
    const { id } = await written();
    await setDemo(db, organizationId, false);
    try {
        const seen = [];
        const api = caller(amina, organizationId, async (input, { onText, onDraw, onEdit, onStep }) => {
            seen.push(input);
            onText("Do");
            onDraw();
            onText("ne.");
            const step = { id: "step-1", type: "web", query: "rates" };
            onStep({ ...step, found: null });
            onStep({ ...step, found: [{ title: "Rates", href: "https://example.com" }] });
            const edit = { section: "Purpose", before: "9", after: "ten" };
            onEdit(edit);
            return {
                text: "Done.",
                edits: [edit],
                offers: [
                    { type: "note", title: "Rates", markdown: "12" },
                    { type: "send", prompt: "When?", to: [{ name: "A", email: `${amina}@example.com` }] },
                ],
                comparison: { documents: [], findings: [] },
                asked: [],
                settled: [],
            };
        });
        const ask = async (text) => {
            const events = [];
            const stream = await api.documents.ask({ id, text, quote: null, section: null, locale: "en" });
            for await (const event of stream) events.push(event);
            return events;
        };
        const events = await ask("Change it");
        const early = events.filter(({ type }) => type === "edit").map(({ edit }) => edit);
        assert.deepEqual(early, events.at(-1).message.edits, "an edit comes before the answer is over");
        assert.deepEqual(events.slice(0, 3), [
            { type: "text", text: "Do" },
            { type: "drawing" },
            { type: "text", text: "ne." },
        ]);
        const [edit] = events.at(-1).message.edits;
        assert.equal(edit.state, "pending");
        await api.documents.settleEdits({ id, edits: [edit.id], state: "accepted" });
        const { messages } = await api.documents.get({ id });
        assert.deepEqual(
            messages.map(({ from, text }) => [from, text]),
            [
                ["person", "Change it"],
                ["assistant", "Done."],
            ],
        );
        assert.equal(messages[1].edits[0].state, "accepted");
        assert.deepEqual(
            messages[1].steps.map(({ type, found }) => [type, found[0].title]),
            [["web", "Rates"]],
            "a look-up is kept once, with what came of it",
        );
        const [button, ...others] = messages[1].actions;
        assert.deepEqual([button.type, others], ["note", []], "nobody sends a question to themselves");
        assert.deepEqual(messages[1].comparison, { documents: [], findings: [] });
        await api.documents.settleAction({ id, actionId: button.id });
        assert.equal((await api.documents.get({ id })).messages[1].actions[0].done, true);
        await ask("Again");
        assert.equal(seen[1].history.length, 2);
        assert.match(seen[1].history[1].text, /buttons offered: note "Rates"/);
        assert.ok(seen[0].offers.includes("submit") && seen[0].offers.includes("create"));
        assert.ok((await seen[0].library.documents()).every((document) => document.id !== id));

        const broken = caller(amina, organizationId, async () => {
            throw new Error("down");
        });
        await assert.rejects(
            async () => {
                const stream = await broken.documents.ask({
                    id,
                    text: "x",
                    quote: null,
                    section: null,
                    locale: "en",
                });
                for await (const _ of stream);
            },
            { code: "INTERNAL_SERVER_ERROR" },
        );
        assert.equal((await api.documents.get({ id })).messages.length, 4);
    } finally {
        await setDemo(db, organizationId);
    }
});

test("a document has settings of its own, which the assistant is told", { skip }, async () => {
    const { api, id } = await written();
    const set = (field, value) => api.documents.setDetail({ id, field, value });
    await set("client", "Atlas");
    await set("buyer", "public");
    await set("procedure", "openMinimum");
    await set("procedure", "openMinimum");
    assert.equal((await actions()).filter((action) => action === "document.detailed").length, 3);
    await set("budget", "90 M DZD");
    const details = async () => (await api.documents.get({ id })).details;
    assert.deepEqual(await details(), {
        client: "Atlas",
        buyer: "public",
        procedure: "openMinimum",
        budget: "90 M DZD",
    });
    await set("buyer", "private");
    assert.equal((await details()).procedure, undefined, "a private buyer has no such procedure");
    await set("client", "");
    assert.deepEqual(await details(), { buyer: "private", budget: "90 M DZD" });

    for (const [field, value] of [
        ["dueOn", "soon"],
        ["buyer", "me"],
        ["procedure", "lottery"],
        ["size", "9"],
    ])
        await assert.rejects(set(field, value), { code: "BAD_REQUEST" });
    await assert.rejects(caller(outsider, otherId).documents.setDetail({ id, field: "client", value: "x" }), {
        code: "NOT_FOUND",
    });

    await setDemo(db, organizationId, false);
    try {
        let told;
        const asking = caller(amina, organizationId, async (input) => {
            told = input.details;
            return { text: "Yes.", edits: [], offers: [], comparison: null, asked: [], settled: [] };
        });
        const request = { id, text: "Why?", quote: null, section: null, locale: "en" };
        for await (const _ of await asking.documents.ask(request));
        assert.ok(told.some((line) => line.startsWith("Buyer: a private company")));
        assert.ok(told.some((line) => /^Budget \(confidential.*: 90 M DZD$/.test(line)));
    } finally {
        await setDemo(db, organizationId);
    }

    for (const status of ["review", "approved"]) await api.documents.setStatus({ id, status });
    await assert.rejects(set("client", "x"), { code: "PRECONDITION_FAILED" });
});

test(
    "files given with a request are read first, kept as sources of the project, and named after",
    { skip },
    async () => {
        const { projectId, id } = await written();
        await setDemo(db, organizationId, false);
        try {
            const key = (name) => `users/${amina}/${randomUUID()}/${name}`;
            const files = ["plan.md", "broken.md"].map((name) => ({ key: key(name), name, size: 9 }));
            let told;
            const api = createCallerFactory(appRouter)({
                db,
                session: {
                    user: { id: amina, email: `${amina}@example.com`, name: amina },
                    activeOrganizationId: organizationId,
                },
                storage: { size: async () => 9, get: async (at) => Buffer.from(at) },
                agent: {
                    configured: () => true,
                    readFile: async ({ name }) => {
                        if (name === "broken.md") throw new Error("no");
                        return { markdown: "Twelve bays.", summary: "" };
                    },
                    assist: async (input) => {
                        told = input;
                        return {
                            text: "Twelve.",
                            edits: [],
                            offers: [],
                            comparison: null,
                            asked: [],
                            settled: [],
                            issues: { found: [], cleared: [] },
                        };
                    },
                },
            });
            const request = { id, text: "How many bays?", quote: null, section: null, locale: "en" };
            const events = [];
            for await (const event of await api.documents.ask({ ...request, files })) events.push(event);
            assert.deepEqual(
                told.files.map(({ name, markdown }) => [name, markdown]),
                [["plan.md", "Twelve bays."]],
            );
            assert.deepEqual(told.unread, ["broken.md"]);
            assert.deepEqual(
                events.slice(0, 2).map(({ step }) => [step.query, step.found]),
                [
                    ["plan.md", null],
                    ["broken.md", null],
                ],
            );
            const [asked] = (await api.documents.get({ id })).messages.slice(-2);
            assert.deepEqual(
                asked.files.map(({ name, href }) => [name, href !== null]),
                [
                    ["plan.md", true],
                    ["broken.md", false],
                ],
            );
            assert.ok(
                (await api.knowledge.ofProject({ projectId })).sources.some(({ title }) =>
                    title.startsWith("plan"),
                ),
            );
            for await (const _ of await api.documents.ask(request));
            assert.match(told.history.at(-2).text, /\[files: plan\.md, broken\.md\]/);

            const theirs = [{ key: `users/${yanis}/${randomUUID()}/a.md`, name: "a.md", size: 9 }];
            await assert.rejects(
                async () => {
                    for await (const _ of await api.documents.ask({ ...request, files: theirs }));
                },
                { code: "NOT_FOUND" },
            );
        } finally {
            await setDemo(db, organizationId);
        }
    },
);

test("a demo's assistant answers about a stored document without the model", { skip }, async () => {
    const { id } = await written();
    const api = caller(amina, organizationId, () => assert.fail("the model was called"));
    const ask = async (input) => {
        let last;
        for await (const event of await api.documents.ask({
            id,
            locale: "en",
            quote: null,
            section: null,
            ...input,
        }))
            last = event;
        return last.message;
    };
    assert.match((await ask({ text: "Anything" })).text, /sample answer/);
    const { markdown, revision } = await api.documents.get({ id });
    const passage = "The supplier must train the drivers.";
    await api.documents.save({ id, markdown: `${markdown}\n\n## Training\n\n${passage}\n`, revision });
    const { edits } = await ask({ text: "Tighten it", quote: passage, section: "Training" });
    assert.deepEqual(
        edits.map(({ before, after, state }) => [before, after, state]),
        [[passage, "The supplier shall train the drivers.", "pending"]],
    );
    assert.equal((await api.documents.get({ id })).messages.length, 4);
});

test("a document is exported as it stands or as it was, samples too", { skip }, async () => {
    const { api: mine, id, title } = await written();
    const kept = new Map();
    const api = caller(amina, organizationId, undefined, {
        put: async (key, bytes, mime) => void kept.set(key, { bytes, mime }),
        downloadUrl: async (key, _seconds, { name }) =>
            `https://example.com/${key}?name=${encodeURIComponent(name)}`,
    });
    const { versions, revision, markdown } = await mine.documents.get({ id });
    await mine.documents.save({ id, markdown: `${markdown}\n\nRenforcé cet été.\n`, revision });

    const file = async (input) => {
        const before = new Set(kept.keys());
        const answer = await api.documents.export({ id, format: "md", locale: "fr", ...input });
        const [key] = [...kept.keys()].filter((item) => !before.has(item));
        assert.ok(key.startsWith(`users/${amina}/`));
        assert.ok(answer.url.includes(key));
        return { ...answer, bytes: kept.get(key).bytes };
    };
    const words = ({ bytes }) => new TextDecoder().decode(bytes);
    const now = await file({});
    assert.ok(now.name.startsWith(title) && now.name.endsWith(".md"));
    assert.match(words(now), /Renforcé cet été/);
    assert.doesNotMatch(words(await file({ versionId: versions[0].id })), /Renforcé/);
    const start = (bytes, length) => new TextDecoder("latin1").decode(bytes.slice(0, length));
    assert.equal(start((await file({ format: "pdf" })).bytes, 4), "%PDF");
    assert.equal(start((await file({ format: "docx" })).bytes, 2), "PK");
    assert.equal((await actions())[0], "document.exported");

    assert.match(words(await file({ id: "kora-oran" })), /240-bed/);
    assert.match(words(await file({ id: "kora-oran", versionId: "v3" })), /200-bed/);
    for (const input of [
        { versionId: "v99", id: "kora-oran" },
        { versionId: randomUUID() },
        { id: randomUUID() },
    ])
        await assert.rejects(api.documents.export({ id, format: "md", locale: "en", ...input }), {
            code: "NOT_FOUND",
        });
    await assert.rejects(caller(outsider, otherId).documents.export({ id, format: "md", locale: "en" }), {
        code: "NOT_FOUND",
    });
});

test("a workspace that isn't a demo counts its own documents", { skip }, async () => {
    const { api, id } = await written();
    await setDemo(db, organizationId, false);
    await assert.rejects(api.documents.dismissIssue({ id: "kora-oran", issueId: "i1", dismissed: true }), {
        code: "NOT_FOUND",
    });
    assert.equal((await api.documents.get({ id })).id, id);
    assert.ok((await api.overview.get()).documents > 0);
    await setDemo(db, organizationId);
});
