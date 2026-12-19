import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
    appRouter,
    createCallerFactory,
    createDataSource,
    holdReview,
    reviewNext,
    scheduleReview,
} from "../dist/index.js";
import { setDemo } from "./demo.mjs";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";
const MINUTE = 60_000;

let db;
const member = `test-${randomUUID()}`;
const organizationId = randomUUID();

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    await db.query(`INSERT INTO "organization" ("id", "name", "slug") VALUES ($1, 'Atlas', $1)`, [
        organizationId,
    ]);
    await setDemo(db, organizationId, false);
    await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, 'T', $2)`, [
        member,
        `${member}@example.com`,
    ]);
    await db.query(`INSERT INTO "member" ("id", "organizationId", "userId") VALUES ($1, $2, $3)`, [
        randomUUID(),
        organizationId,
        member,
    ]);
});

after(async () => {
    if (skip) return;
    await db.query(`DELETE FROM "organization" WHERE "id" = $1`, [organizationId]);
    await db.query(`DELETE FROM "user" WHERE "id" = $1`, [member]);
    await db.destroy();
});

const api = (configured = true) =>
    createCallerFactory(appRouter)({
        db,
        session: {
            user: { id: member, email: `${member}@example.com`, name: "T" },
            activeOrganizationId: organizationId,
        },
        storage: {},
        agent: { configured: () => configured },
    });

const TEXT = `# Fleet

## 1. Purpose

The depot runs **500 trucks** day and night.

## 2. Energy

Generators start quickly and cover the depot. The supplier must deliver them.

## 3. Penalties

The supplier pays penalties when it is late.
`;

const QUICKLY = {
    category: "ambiguity",
    quote: "Generators start quickly and cover the depot.",
    section: "2. Energy",
    summary: "“Quickly” can't be tested",
    explanation: "Nobody can refuse a slow one.",
    against: null,
};
const WARRANTY = {
    category: "missing",
    quote: null,
    section: "3. Penalties",
    summary: "No ceiling for the penalties",
    explanation: "They could grow without end.",
    against: null,
};

/** A document nobody has touched for an hour, due since its last edit. */
async function written({ markdown = TEXT, projectId, title = `Fleet ${randomUUID()}` } = {}) {
    projectId ??= (await api().projects.create({ name: "Fleet", client: "" })).id;
    const [{ id }] = await db.query(
        `INSERT INTO "document" ("projectId", "title", "kind", "markdown", "updatedAt")
         VALUES ($1, $2, 'cdc', $3, now() - interval '1 hour') RETURNING "id"`,
        [projectId, title, markdown],
    );
    await scheduleReview(db, id, { soon: true });
    return { id, projectId, title };
}

/** An agent whose review answers for one document, and finds nothing in any other that is due. */
function reviewer({ title }, review) {
    const inputs = [];
    return {
        inputs,
        configured: () => true,
        review: async (input, options) => {
            if (input.document.title !== title) return { found: [], cleared: [] };
            inputs.push(input);
            const made = await (typeof review === "function" ? review(input, options) : review);
            return Array.isArray(made) ? { found: made, cleared: [] } : made;
        },
    };
}
const drain = async (agent, source = db) => {
    while (await reviewNext({ db: source, agent }));
};
const row = async (id) =>
    (
        await db.query(
            `SELECT "revision", "reviewedRevision", "reviewDueAt" FROM "document" WHERE "id" = $1`,
            [id],
        )
    )[0];
const edit = async (id, from, to) => {
    const { markdown, revision } = await api().documents.get({ id });
    assert.ok(markdown.includes(from));
    return api().documents.save({ id, markdown: markdown.replace(from, to), revision });
};
/** As if everything had happened this much earlier. */
const age = (id, ms) =>
    db.query(
        `UPDATE "document" SET "updatedAt" = "updatedAt" - $2 * interval '1 millisecond',
             "reviewDueAt" = "reviewDueAt" - $2 * interval '1 millisecond' WHERE "id" = $1`,
        [id, ms],
    );

test(
    "a text is read once it has rested some seconds, and after a minute of edits at the latest",
    { skip },
    async () => {
        const document = await written();
        const { id } = document;
        const agent = reviewer(document, [QUICKLY]);
        await drain(agent);
        assert.equal(agent.inputs.length, 1, "a fresh draft is read at once");

        await scheduleReview(db, id, { soon: true });
        await drain(agent);
        assert.equal(agent.inputs.length, 1, "the same text isn't read twice");

        await edit(id, "day and night", "all day");
        await drain(agent);
        assert.equal(agent.inputs.length, 1);
        await age(id, 5_000);
        await drain(agent);
        assert.equal(agent.inputs.length, 2);
        const [first, second] = agent.inputs;
        assert.deepEqual([first.quick, first.changed], [false, null]);
        assert.deepEqual(
            [second.quick, second.changed.map(({ heading }) => heading)],
            [true, ["1. Purpose"]],
        );
        assert.deepEqual(
            second.issues.map(({ summary, dismissed }) => [summary, dismissed]),
            [[QUICKLY.summary, false]],
        );

        for (let tries = 0; tries < 32 && agent.inputs.length < 3; tries++) {
            await edit(id, "# Fleet", "# Fleet ");
            await drain(agent);
            assert.ok(tries > 25 || agent.inputs.length === 2, "not while somebody writes");
            await age(id, 2_000);
        }
        assert.equal(agent.inputs.length, 3, "edits without a pause put it off for a minute in all");
    },
);

test(
    "sending for review has it read at once; an approved document and a demo are never read",
    { skip },
    async () => {
        const document = await written();
        const { id } = document;
        const agent = reviewer(document, []);
        await drain(agent);
        await edit(id, "day and night", "all day");
        await api().documents.setStatus({ id, status: "review" });
        await drain(agent);
        assert.equal(agent.inputs.length, 2);

        await edit(id, "all day", "all night");
        await api().documents.setStatus({ id, status: "approved" });
        await age(id, 10 * MINUTE);
        await drain(agent);
        assert.equal(agent.inputs.length, 2);

        await api().documents.setStatus({ id, status: "draft" });
        await setDemo(db, organizationId);
        await drain(agent);
        assert.equal(agent.inputs.length, 2);
        await setDemo(db, organizationId, false);
        await drain(agent);
        assert.equal(agent.inputs.length, 3);
    },
);

test("issues keep their id, stay dismissed, and go with their passage", { skip }, async () => {
    const document = await written();
    const { id } = document;
    const issues = async () => (await api().documents.get({ id })).issues;
    await drain(reviewer(document, [QUICKLY, WARRANTY, { ...QUICKLY, quote: "words that aren't there" }]));
    const [first, second] = (await issues()).sort((a, b) => a.category.localeCompare(b.category));
    assert.equal((await issues()).length, 2);
    await api().documents.dismissIssue({ id, issueId: second.id, dismissed: true });

    await edit(id, "start quickly", "start very quickly");
    await age(id, 2 * MINUTE);
    const again = reviewer(document, [
        { ...QUICKLY, quote: "Generators start very quickly and cover the depot.", summary: "How quickly?" },
        { ...WARRANTY, summary: "The penalties have no ceiling" },
    ]);
    await drain(again);
    assert.deepEqual(
        again.inputs[0].issues.map(({ id, dismissed }) => [id, dismissed]),
        [[second.id, true]],
    );
    const found = await issues();
    assert.equal(found.length, 2);
    assert.equal(found.find(({ id }) => id === first.id).summary, "How quickly?");
    assert.equal(found.find(({ id }) => id === second.id).dismissed, true);

    await edit(id, "Generators start very quickly and cover the depot. ", "");
    assert.equal((await issues()).length, 2, "an undo may still bring it back");
    await age(id, 2 * MINUTE);
    await drain(reviewer(document, []));
    assert.deepEqual(
        (await issues()).map((issue) => issue.id),
        [second.id],
    );
    assert.equal((await api().overview.get()).issues.filter((issue) => issue.document.id === id).length, 0);
});

test("what the agent clears goes, and what it says nothing of stays", { skip }, async () => {
    const document = await written();
    const { id } = document;
    const issues = async () => (await api().documents.get({ id })).issues;
    await drain(reviewer(document, [QUICKLY, WARRANTY]));
    await edit(id, "day and night", "all day");
    await age(id, MINUTE);
    await drain(reviewer(document, []));
    assert.equal((await issues()).length, 2);
    const { id: gone } = (await issues()).find(({ category }) => category === "missing");
    await edit(id, "all day", "at night");
    await age(id, MINUTE);
    await drain(reviewer(document, { found: [], cleared: [gone] }));
    assert.deepEqual(
        (await issues()).map(({ summary }) => summary),
        [QUICKLY.summary],
    );
});

test("a contradiction leads to the other document, and goes when that one changes", { skip }, async () => {
    const other = await written({ markdown: "# Network\n\n## Openings\n\nThe depot has 400 trucks.\n" });
    const document = await written({ projectId: other.projectId });
    const against = {
        document: { id: other.id, title: other.title, kind: "cdc" },
        section: "Openings",
        quote: "The depot has 400 trucks.",
    };
    const issue = {
        ...QUICKLY,
        category: "contradiction",
        section: "1. Purpose",
        quote: "The depot runs 500 trucks day and night.",
        against,
    };
    const agent = reviewer(document, [issue]);
    await drain(agent);
    assert.deepEqual(
        agent.inputs[0].others.map(({ id }) => id),
        [other.id],
    );
    const issues = async () => (await api().documents.get({ id: document.id })).issues;
    assert.deepEqual((await issues())[0].against, against);

    await edit(other.id, "400 trucks", "500 trucks");
    await edit(document.id, "# Fleet", "# The fleet");
    await age(document.id, 2 * MINUTE);
    await drain(reviewer(document, []));
    assert.deepEqual(await issues(), []);
});

test("what still applies is kept when the text changed during the run", { skip }, async () => {
    const document = await written();
    const { id } = document;
    const agent = reviewer(document, async () => {
        await edit(id, "pays penalties when it is late", "pays 1% a day when it is late");
        return [
            QUICKLY,
            {
                ...QUICKLY,
                category: "missing",
                section: "3. Penalties",
                quote: "The supplier pays penalties when it is late.",
            },
        ];
    });
    await drain(agent);
    const { issues } = await api().documents.get({ id });
    assert.deepEqual(
        issues.map(({ quote }) => quote),
        [QUICKLY.quote],
    );
    assert.equal(agent.inputs.length, 1, "the new text rests first");
    await age(id, 2 * MINUTE);
    await drain(reviewer(document, [QUICKLY]));
    assert.equal((await row(id)).reviewDueAt, null);
});

test("two processes never read the same document", { skip }, async () => {
    const document = await written();
    const second = createDataSource(url);
    await second.initialize();
    let at = 0;
    let most = 0;
    const agent = reviewer(document, async () => {
        most = Math.max(most, ++at);
        await new Promise((resolve) => setTimeout(resolve, 150));
        at--;
        return [QUICKLY];
    });
    await Promise.all([drain(agent), drain(agent, second), drain(agent), drain(agent, second)]);
    await second.destroy();
    assert.deepEqual([agent.inputs.length, most], [1, 1]);
    assert.equal((await api().documents.get({ id: document.id })).issues.length, 1);
});

test(
    "a process that dies mid-run leaves the document to the others, and can't store what it finds later",
    { skip },
    async () => {
        const document = await written();
        let answer;
        let started;
        const reading = new Promise((resolve) => (started = resolve));
        const lost = reviewer(document, () => {
            started();
            return new Promise((resolve) => (answer = resolve));
        });
        const run = reviewNext({ db, agent: lost });
        // Others may be due in this database: they are read first, without an answer to wait for.
        const reached = await Promise.race([reading.then(() => true), run.then(() => false)]);
        if (!reached) void drain(lost);
        await reading;
        await db.query(
            `SELECT pg_terminate_backend(l."pid") FROM pg_locks l, (SELECT hashtextextended($1, 0) AS "key") k
         WHERE l."locktype" = 'advisory' AND (l."classid"::bigint << 32 | l."objid"::bigint) = k."key"`,
            [`review/${document.id}`],
        );
        const next = reviewer(document, [QUICKLY]);
        for (let tries = 0; tries < 50 && !next.inputs.length; tries++) {
            await drain(next);
            await new Promise((resolve) => setTimeout(resolve, 20));
        }
        assert.equal(next.inputs.length, 1);
        answer([WARRANTY]);
        if (reached) assert.equal(await run, false);
        const { issues, review } = await api().documents.get({ id: document.id });
        assert.deepEqual(
            issues.map(({ summary }) => summary),
            [QUICKLY.summary],
        );
    },
);

test("a failure is tried again later, and nothing is read while the agent is off", { skip }, async () => {
    const document = await written();
    const { id } = document;
    const agent = reviewer(document, async () => {
        throw new Error("down");
    });
    await drain(agent);
    await drain(agent);
    assert.equal(agent.inputs.length, 1);
    const { reviewDueAt, reviewedRevision } = await row(id);
    assert.ok(reviewDueAt - Date.now() > 10 * MINUTE);
    assert.equal(reviewedRevision, null);
    await age(id, 16 * MINUTE);
    assert.equal(await reviewNext({ db, agent: { configured: () => false } }), false);
    const working = reviewer(document, []);
    await drain(working);
    assert.equal(working.inputs.length, 1);
});

test("projects and the overview follow the open issues", { skip }, async () => {
    const before = await api().overview.get();
    const document = await written();
    const { id, projectId, title } = document;
    await drain(reviewer(document, [QUICKLY, WARRANTY]));
    const project = () => api().projects.get({ id: projectId });
    const listed = async (status) =>
        (await api().projects.list({ status })).entries.find((entry) => entry.id === projectId)?.issues;
    assert.deepEqual([(await project()).status, (await project()).issues], ["attention", 2]);
    assert.equal(await listed("attention"), 2);
    assert.equal(await listed("inProgress"), undefined);

    const overview = await api().overview.get();
    assert.equal(overview.caught, before.caught + 2);
    assert.equal(overview.requirements, before.requirements + 1);
    const mine = overview.issues.filter((issue) => issue.document.id === id);
    assert.deepEqual(
        mine.map(({ category }) => category),
        ["missing", "ambiguity"],
    );
    assert.deepEqual([mine[0].document.title, mine[0].project.name], [title, "Fleet"]);

    const [issue] = (await api().documents.get({ id })).issues.filter(({ quote }) => quote === null);
    await api().documents.dismissIssue({ id, issueId: issue.id, dismissed: true });
    assert.equal((await project()).issues, 1);
    await edit(id, "start quickly", "start within 10 seconds");
    assert.deepEqual([(await project()).status, (await project()).issues], ["inProgress", 0]);
    assert.equal(await listed("inProgress"), 0);
    assert.equal((await api().overview.get()).caught, before.caught + 2, "settled ones still count");
});

test(
    "an issue goes once the changes proposed for it are accepted, and stays if one is rejected",
    { skip },
    async () => {
        const document = await written();
        const { id } = document;
        await drain(reviewer(document, [QUICKLY, WARRANTY]));
        const issues = async () => (await api().documents.get({ id })).issues;
        const { id: missing } = (await issues()).find(({ quote }) => quote === null);
        const asked = [];
        const assist = async (input, { onEdit }) => {
            asked.push(input.issue);
            const edits = ["Penalties stop at 10%.", "They are per day."].map((after) => ({
                section: "3. Penalties",
                before: "",
                after,
            }));
            edits.forEach(onEdit);
            return {
                text: "Done.",
                edits,
                offers: [],
                comparison: null,
                issues: { found: [], cleared: [] },
                asked: [],
                settled: [],
            };
        };
        const fix = async (issue) => {
            const caller = createCallerFactory(appRouter)({
                db,
                session: {
                    user: { id: member, email: `${member}@example.com`, name: "T" },
                    activeOrganizationId: organizationId,
                },
                storage: {},
                agent: { configured: () => true, assist },
            });
            const request = { id, text: "Fix it", quote: null, section: "3. Penalties", locale: "en", issue };
            let done;
            for await (const event of await caller.documents.ask(request)) done = event;
            return done.message.edits;
        };
        const settle = (edit, state) => api().documents.settleEdits({ id, edits: [edit.id], state });

        const first = await fix(missing);
        assert.deepEqual(
            first.map(({ issueId }) => issueId),
            [missing, missing],
        );
        await settle(first[0], "accepted");
        await settle(first[1], "rejected");
        assert.equal((await issues()).length, 2);

        const second = await fix(missing);
        await settle(second[0], "accepted");
        assert.equal((await issues()).length, 2, "one still waits");
        await settle(second[1], "accepted");
        assert.deepEqual(
            (await issues()).map(({ category }) => category),
            ["ambiguity"],
        );
        await fix(missing);
        assert.deepEqual(asked, [missing, missing, undefined], "one that is gone is no longer named");
    },
);

test("what it finds by itself is told in the chat, once until someone speaks", { skip }, async () => {
    const document = await written();
    const { id } = document;
    const messages = async () => (await api().documents.get({ id })).messages.map(({ text }) => text);
    const find = async (found, note) => {
        await age(id, 2 * MINUTE);
        await drain(reviewer(document, { found, cleared: [], note }));
    };
    await find([QUICKLY], "The start isn't testable.");
    assert.deepEqual(await messages(), ["The start isn't testable."]);
    await edit(id, "day and night", "all day");
    await find([QUICKLY], "Nothing new here.");
    assert.deepEqual(await messages(), ["The start isn't testable."], "an issue found again is no news");
    await edit(id, "all day", "all night");
    await find([WARRANTY], "Penalties have no ceiling.");
    assert.deepEqual(await messages(), ["Penalties have no ceiling."], "it takes the place of the last one");
});

test("a reading gives way to the chat, and starts over once it has answered", { skip }, async () => {
    const document = await written();
    const { id } = document;
    let begun;
    const started = new Promise((resolve) => (begun = resolve));
    const slow = reviewer(
        document,
        (_, { signal }) =>
            new Promise((_, reject) => {
                signal.addEventListener("abort", () => reject(signal.reason));
                begun();
            }),
    );
    const reading = reviewNext({ db, agent: slow });
    await started;
    const release = holdReview(id);
    await reading;
    const after = reviewer(document, [QUICKLY]);
    await drain(after);
    assert.equal(after.inputs.length, 0, "not while an answer is written");
    release();
    await drain(after);
    assert.equal(after.inputs.length, 1, "and it wasn't taken for a failure");
});
