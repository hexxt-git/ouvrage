import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { appRouter, createCallerFactory, createDataSource } from "../dist/index.js";
import { setDemo } from "./demo.mjs";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db;
const [u1, u2, u3] = ["a", "b", "c"].map((name) => `test-${name}-${randomUUID()}`);
const organizationId = randomUUID();

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    await db.query(`INSERT INTO "organization" ("id", "name", "slug") VALUES ($1, 'O', $1)`, [
        organizationId,
    ]);
    await setDemo(db, organizationId);
    for (const user of [u1, u2, u3]) {
        await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, $1, $2)`, [
            user,
            `${user}@example.com`,
        ]);
        await db.query(`INSERT INTO "member" ("id", "organizationId", "userId") VALUES ($1, $2, $3)`, [
            randomUUID(),
            organizationId,
            user,
        ]);
    }
});

after(async () => {
    if (skip) return;
    await db.query(`DELETE FROM "organization" WHERE "id" = $1`, [organizationId]);
    await db.query(`DELETE FROM "user" WHERE "id" = ANY($1)`, [[u1, u2, u3]]);
    await db.destroy();
});

const caller = (id, activeOrganizationId = organizationId) =>
    createCallerFactory(appRouter)({
        db,
        session: { user: { id, email: `${id}@example.com`, name: id }, activeOrganizationId },
        storage: {},
        agent: { configured: () => true },
    });

const projectId = "sahara";
const locale = "en";
const answer = { text: "500 trucks", value: "500 trucks" };

test(
    "an interview belongs to one person, shows on its project, and ends as a document",
    { skip },
    async () => {
        const mine = caller(u1).interviews;
        const project = () => caller(u1).projects.get({ id: projectId });
        const { question } = await mine.get({ projectId, locale });
        assert.deepEqual((await project()).interviews, []);

        const after = await mine.answer({ projectId, questionId: question.id, answer, locale });
        assert.equal(after.steps.length, 1);
        assert.equal((await project()).interviews[0].answers, 1);
        assert.equal((await caller(u2).interviews.get({ projectId, locale })).steps.length, 0);
        assert.deepEqual((await caller(u2).projects.get({ id: projectId })).interviews, []);

        await assert.rejects(mine.finish({ projectId }), { code: "PRECONDITION_FAILED" });
        await mine.skip({ projectId, questionId: "way" });
        await mine.skip({ projectId, questionId: "choose" });
        const before = (await project()).documents.length;
        const { id, title } = await mine.finish({ projectId });
        const { documents, interviews } = await project();
        assert.equal(documents.length, before + 1);
        assert.deepEqual([documents[0].id, documents[0].title, documents[0].status], [id, title, "draft"]);
        assert.deepEqual(interviews, []);

        const { documents: editor } = caller(u1);
        assert.match((await editor.get({ id })).markdown, new RegExp(`^# ${title}`));
        await editor.setStatus({ id, status: "review" });
        assert.equal((await project()).documents[0].status, "review");
        await assert.rejects(caller(u1, randomUUID()).documents.get({ id }), { code: "FORBIDDEN" });
    },
);

test("unknown projects, questions and people are refused", { skip }, async () => {
    const { interviews } = caller(u3);
    await assert.rejects(interviews.get({ projectId: "nope", locale }), { code: "NOT_FOUND" });
    await assert.rejects(interviews.answer({ projectId, questionId: "nope", answer, locale }), {
        code: "NOT_FOUND",
    });
    await assert.rejects(
        interviews.assign({ projectId, questionId: "need", emails: [`${u3}@example.com`] }),
        { code: "BAD_REQUEST" },
    );
});

test(
    "what is typed is stored as it comes, for its writer alone, and gone once answered",
    { skip },
    async () => {
        const mine = caller(u2).interviews;
        const typed = async () => (await mine.get({ projectId, locale })).typed;
        const kept = { projectId, questionId: "need", locale, value: "300 tr", source: null };
        await mine.keep({ ...kept, answer: null });
        assert.deepEqual(await typed(), { need: { value: "300 tr", source: null } });
        assert.deepEqual((await caller(u3).interviews.get({ projectId, locale })).typed, {});
        assert.equal((await caller(u2).projects.get({ id: projectId })).interviews[0].answers, 0);

        await mine.answer({ projectId, questionId: "need", answer, locale });
        assert.deepEqual(await typed(), {});
        const changed = { text: "9 trucks", value: "9 trucks" };
        const { steps } = await mine.keep({ ...kept, value: "9 trucks", answer: changed });
        assert.deepEqual(steps[0].answer, changed, "an answer already given changes as it is typed");
        await assert.rejects(mine.keep({ ...kept, value: "x".repeat(60_000), answer: null }), {
            code: "BAD_REQUEST",
        });
    },
);

test("a question goes to several people, never to oneself", { skip }, async () => {
    const { interviews } = caller(u3);
    const { project } = await interviews.get({ projectId, locale });
    assert.ok(project.people.every(({ email }) => email !== `${u3}@example.com`));
    const emails = project.people.slice(0, 2).map(({ email }) => email);
    const { steps } = await interviews.assign({ projectId, questionId: "need", emails });
    assert.deepEqual(
        steps[0].assignees.map(({ email }) => email),
        emails,
    );
});

test("a person prepares several documents of a project at once", { skip }, async () => {
    const { interviews, projects } = caller(u1);
    const { id } = await projects.create({ name: "Two at once", client: "" });
    const [one, two] = [randomUUID(), randomUUID()].map((interviewId) => ({ projectId: id, interviewId }));
    const open = async () => (await projects.get({ id })).interviews.map((item) => [item.id, item.answers]);
    await interviews.answer({ ...one, questionId: "need", answer, locale });
    assert.deepEqual((await interviews.get({ ...two, locale })).steps, []);
    await interviews.keep({ ...two, questionId: "need", value: "Tyres", answer: null, source: null, locale });
    assert.deepEqual(await open(), [
        [two.interviewId, 0],
        [one.interviewId, 1],
    ]);
    const listed = (await interviews.open()).filter(({ project }) => project.id === id);
    assert.deepEqual([listed.length, listed[0].project.name], [2, "Two at once"]);
    assert.ok((await caller(u2).interviews.open()).every(({ project }) => project.id !== id));

    await interviews.discard(two);
    assert.deepEqual(await open(), [[one.interviewId, 1]]);
    await interviews.skip({ ...one, questionId: "way" });
    await interviews.skip({ ...one, questionId: "choose" });
    await interviews.finish(one);
    assert.deepEqual(await open(), []);
    await assert.rejects(interviews.get({ projectId: id, interviewId: "a/b", locale }), {
        code: "BAD_REQUEST",
    });

    await interviews.answer({ ...two, questionId: "need", answer, locale });
    await projects.remove({ id });
    const left = await db.query(`SELECT 1 FROM "interview" WHERE "projectId" LIKE $1`, [`%${id}%`]);
    assert.equal(left.length, 0);
});

test("a demo's document keeps the questions left, without the model", { skip }, async () => {
    const { interviews, projects, questions, documents } = caller(u1);
    const { id: projectId } = await projects.create({ name: "Left open", client: "" });
    await interviews.answer({ projectId, questionId: "need", answer, locale });
    await interviews.skip({ projectId, questionId: "way" });
    const { question } = await interviews.skip({ projectId, questionId: "choose" });
    const typed = { questionId: question.id, value: "half typed", answer: null, source: null };
    await interviews.keep({ projectId, ...typed, locale });
    const { id: documentId } = await interviews.finish({ projectId });

    const left = await questions.list({ documentId });
    assert.deepEqual(
        left.map(({ question, status }) => [question.id, status]),
        [
            [question.id, "open"],
            ["way", "open"],
            ["choose", "open"],
        ],
    );
    assert.equal(left[0].typed.value, "half typed");

    const way = { documentId, questionId: "way" };
    const file = { name: "plan.pdf", size: 9, key: `users/${u1}/x/plan.pdf` };
    assert.deepEqual(await questions.look({ ...way, files: [file] }), { answer: null });
    await questions.answer({ ...way, answer: { text: "We buy", value: "We buy" } });
    const request = { id: documentId, text: "Add it", quote: null, section: null, locale, answered: "way" };
    let last;
    for await (const event of await documents.ask(request)) last = event;
    assert.match(last.message.edits[0].after, /We buy$/);
    assert.equal((await questions.list({ documentId })).length, 2);
});

test("people, projects and documents can be found to be tagged", { skip }, async () => {
    const { tags, projects } = caller(u1);
    const people = await tags.search({ locale, kind: "people", query: u2.slice(0, 12) });
    assert.ok(people.some(({ type, email }) => type === "person" && email === `${u2}@example.com`));
    const { id } = await projects.create({ name: "Zephyr", client: "" });
    const [project] = await tags.search({ locale, kind: "things", query: "zeph" });
    assert.deepEqual([project.type, project.id], ["project", id]);
    const [first] = await tags.search({ locale, kind: "things", query: "", projectId });
    assert.deepEqual([first.type, first.project.id], ["document", projectId]);
    await assert.rejects(caller(u1, randomUUID()).tags.search({ locale, kind: "people", query: "" }), {
        code: "FORBIDDEN",
    });
});

test("without the demo there are no samples", { skip }, async () => {
    await setDemo(db, organizationId, false);
    await assert.rejects(caller(u1).interviews.get({ projectId, locale }), { code: "NOT_FOUND" });
    await setDemo(db, organizationId);
});
