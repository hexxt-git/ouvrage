import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { UnreadableFileError } from "@ouvrage/agent";
import { appRouter, createCallerFactory, createDataSource } from "../dist/index.js";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db;
const [amina, karim, lina, stranger, outsider] = ["a", "k", "l", "s", "o"].map(
    (name) => `test-${name}-${randomUUID()}`,
);
const people = [amina, karim, lina, stranger, outsider];
const [organizationId, otherId] = [randomUUID(), randomUUID()];
const locale = "en";
const emailOf = (id) => `${id}@example.com`;

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    for (const id of [organizationId, otherId])
        await db.query(`INSERT INTO "organization" ("id", "name", "slug") VALUES ($1, 'O', $1)`, [id]);
    for (const user of people) {
        await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, $1, $2)`, [
            user,
            emailOf(user),
        ]);
        await db.query(`INSERT INTO "member" ("id", "organizationId", "userId") VALUES ($1, $2, $3)`, [
            randomUUID(),
            user === outsider ? otherId : organizationId,
            user,
        ]);
    }
});

after(async () => {
    if (skip) return;
    await db.query(`DELETE FROM "organization" WHERE "id" = ANY($1)`, [[organizationId, otherId]]);
    await db.query(`DELETE FROM "user" WHERE "id" = ANY($1)`, [people]);
    await db.destroy();
});

const question = (id, input = { type: "text" }) => ({ id, prompt: `${id}?`, input });
const found = (id, rest = {}) => ({
    title: "Fleet",
    kind: "cdc",
    needs: [{ id: "n", label: "Need", status: "missing" }],
    dropped: [],
    question: id && (typeof id === "string" ? question(id) : id),
    ...rest,
});

/**
 * An agent that does as it is told. It asks q1, q2… as many as there are steps, unless `nextStep` is replaced, and
 * remembers what it was asked.
 */
function stub(overrides = {}) {
    const calls = {
        nextStep: [],
        write: [],
        readFile: [],
        answerFrom: [],
        listen: [],
        assist: [],
        importFile: [],
        sortFile: [],
    };
    const acts = {
        nextStep: async ({ asked }) => found(`q${asked.length}`),
        write: async ({ asked }, { onSection }) => {
            const section = {
                id: "s",
                heading: "Purpose",
                markdown: asked.map(({ answer }) => answer?.text).join(" "),
            };
            onSection(section);
            return [section];
        },
        readFile: async ({ bytes }) => ({ markdown: Buffer.from(bytes).toString(), summary: "A file." }),
        answerFrom: async () => null,
        listen: async () => ({ answers: [], noted: true, reply: "Noted.", offer: null }),
        ...overrides,
    };
    const agent = { configured: () => true };
    for (const name of Object.keys(calls))
        agent[name] = (input, options) => {
            calls[name].push(input);
            return acts[name](input, options);
        };
    return { agent, acts, calls };
}

/** A project of Amina and Karim and Lina, with files and emails kept in memory. */
async function setUp(overrides) {
    const { agent, acts, calls } = stub(overrides);
    const files = new Map();
    const emails = [];
    const caller = (id, organization = organizationId) =>
        createCallerFactory(appRouter)({
            db,
            session: {
                user: { id, email: emailOf(id), name: id },
                activeOrganizationId: organization,
            },
            storage: {
                size: async (key) => files.get(key)?.length ?? null,
                get: async (key) => files.get(key),
            },
            email: { send: async (message) => void emails.push(message) },
            agent,
        });
    const { id: projectId } = await caller(amina).projects.create({
        name: "Sahara",
        client: "",
        memberIds: [karim, lina],
    });
    const mine = caller(amina).interviews;
    const get = () => mine.get({ projectId, locale });
    const answer = (questionId, text) =>
        mine.answer({ projectId, questionId, locale, answer: { text, value: text } });
    const until = async (check, what = "it never came") => {
        for (let tries = 0; tries < 400; tries++) {
            const now = await get();
            if (check(now)) return now;
            await sleep(25);
        }
        assert.fail(what);
    };
    const asks = (id) => until(({ question }) => question?.id === id, `${id} was never asked`);
    const upload = (userId, text, name = "brief.md") => {
        const key = `users/${userId}/${randomUUID()}/${name}`;
        files.set(key, Buffer.from(text));
        return { key, name, size: text.length, mime: "text/markdown" };
    };
    return { projectId, caller, mine, get, answer, until, asks, upload, acts, calls, emails };
}

/** A promise settled from outside. */
function held() {
    let release;
    const promise = new Promise((resolve) => (release = resolve));
    return { promise, release };
}

test("the agent chooses each question, after the answer is stored", { skip }, async () => {
    const { projectId, get, answer, asks, calls, acts, caller } = await setUp();
    const first = await get();
    assert.deepEqual([first.question.id, first.scripted, first.thinking], ["need", false, false]);
    assert.equal(calls.nextStep.length, 0, "opening the page asks the model nothing");
    const wait = held();
    acts.nextStep = async () => (await wait.promise, found("q1"));
    const after = await answer("need", "500 trucks");
    assert.deepEqual(
        [after.thinking, after.question, after.steps[0].answer.text],
        [true, null, "500 trucks"],
    );
    wait.release();
    const next = await asks("q1");
    assert.deepEqual([next.title, next.kind, next.thinking, next.needs.length], ["Fleet", "cdc", false, 1]);
    const { interviews } = await caller(amina).projects.get({ id: projectId });
    assert.deepEqual(
        interviews.map(({ id, title, kind, answers }) => [id, title, kind, answers]),
        [["first", "Fleet", "cdc", 1]],
    );
    await assert.rejects(answer("nope", "x"), { code: "NOT_FOUND" });
});

test("a question sent from one of several interviews comes back to that one", { skip }, async () => {
    const { projectId, caller, mine, answer } = await setUp();
    await answer("need", "500 trucks");
    const second = { projectId, interviewId: randomUUID() };
    await mine.get({ ...second, locale });
    await mine.assign({ ...second, questionId: "need", emails: [emailOf(karim)] });
    const { questions } = await caller(amina).projects.get({ id: projectId });
    const ask = questions.find(({ mine }) => !mine);
    assert.equal(ask.interviewId, second.interviewId);
    const sent = { projectId, id: ask.id };
    await caller(karim).interviews.reply({ ...sent, answer: { text: "Tyres", value: "Tyres" } });
    const textIn = async (which) => (await mine.get({ ...which, locale })).steps[0].answer.text;
    assert.deepEqual([await textIn(second), await textIn({ projectId })], ["Tyres", "500 trucks"]);

    await mine.discard(second);
    await assert.rejects(caller(karim).interviews.sent(sent), { code: "NOT_FOUND" });
    assert.equal((await mine.get({ projectId, locale })).steps.length, 1);
});

test("a request sent again changes nothing", { skip }, async () => {
    const { answer, asks, calls } = await setUp();
    await answer("need", "500 trucks");
    await asks("q1");
    const again = await answer("need", "500 trucks");
    assert.equal(again.question.id, "q1");
    await sleep(100);
    assert.equal(calls.nextStep.length, 1);
});

test("when the agent fails the answers stay, and it can be asked again", { skip }, async () => {
    const { projectId, mine, answer, until, asks, acts } = await setUp();
    const works = acts.nextStep;
    acts.nextStep = async () => {
        throw new Error("down");
    };
    await answer("need", "500 trucks");
    const stalled = await until((now) => now.stalled);
    assert.deepEqual([stalled.question, stalled.thinking, stalled.steps.length], [null, false, 1]);
    acts.nextStep = works;
    await mine.resume({ projectId });
    assert.equal((await asks("q1")).stalled, false);
});

test("a thought cut off by a restart is picked up when the interview is opened", { skip }, async () => {
    const { answer, asks, projectId } = await setUp();
    await answer("need", "500 trucks");
    await asks("q1");
    await db.query(
        `UPDATE "interview" SET "state" = "state" || '{"owed": true, "question": null}' WHERE "projectId" = $1`,
        [projectId],
    );
    await asks("q1");
});

test("what comes back for an interview that moved on is thrown away", { skip }, async () => {
    const { projectId, mine, answer, asks, acts, calls } = await setUp();
    await answer("need", "500 trucks");
    await asks("q1");
    const slow = held();
    acts.nextStep = async ({ asked }) => {
        if (calls.nextStep.length > 2) return found(`after-${asked.map(({ answer }) => answer?.text)}`);
        await slow.promise;
        return found("late");
    };
    await answer("q1", "one");
    // Another tab corrects the first answer meanwhile.
    await answer("need", "9 trucks");
    slow.release();
    const now = await asks("after-9 trucks,one");
    assert.equal(now.steps[0].answer.text, "9 trucks");
    await mine.restart({ projectId });
    const fresh = await asks("need");
    assert.deepEqual([fresh.steps, fresh.draft, fresh.title], [[], null, null]);
});

test("a late result never lands in an interview started over", { skip }, async () => {
    const { projectId, mine, answer, get, acts } = await setUp();
    const slow = held();
    acts.nextStep = async () => (await slow.promise, found("late"));
    await answer("need", "500 trucks");
    await mine.restart({ projectId });
    slow.release();
    await sleep(150);
    assert.deepEqual([(await get()).question.id, (await get()).title], ["need", null]);
});

test("many answers at once are all kept", { skip }, async () => {
    const { projectId, mine, answer, get, asks } = await setUp();
    await answer("need", "500 trucks");
    await asks("q1");
    await answer("q1", "one");
    await asks("q2");
    const keep = (questionId, text) =>
        mine.keep({ projectId, questionId, locale, value: text, answer: { text, value: text } });
    // Until something is typed for it, a new answer to another question takes this one away.
    await keep("q2", "typ");
    await Promise.all([
        keep("need", "8 trucks"),
        keep("q1", "two"),
        keep("q2", "typed"),
        answer("need", "8 trucks"),
    ]);
    const { steps, typed } = await get();
    assert.deepEqual(
        steps.map(({ answer }) => answer.text),
        ["8 trucks", "two"],
    );
    assert.equal(typed.q2.value, "typed");
});

test(
    "a corrected answer is thought through once closed; what it hides comes back with it",
    { skip },
    async () => {
        const { projectId, mine, answer, asks, acts, calls, get } = await setUp();
        await answer("need", "buy");
        await asks("q1");
        await answer("q1", "warranty");
        await asks("q2");
        acts.nextStep = async ({ asked }) => {
            const buys = asked[0].answer.text === "buy";
            return found(buys ? "q2" : "lease", { dropped: buys ? [] : ["q1"] });
        };
        const keep = (text) =>
            mine.keep({ projectId, questionId: "need", locale, value: text, answer: { text, value: text } });
        const before = calls.nextStep.length;
        await keep("le");
        await keep("lease");
        assert.equal(calls.nextStep.length, before, "nothing is asked of the model while typing");
        await mine.rethink({ projectId });
        assert.deepEqual(
            (await asks("lease")).steps.map(({ question }) => question.id),
            ["need"],
        );
        await mine.rethink({ projectId });
        await sleep(80);
        assert.equal(calls.nextStep.length, before + 1, "closing it unchanged asks nothing");
        await keep("buy");
        await mine.rethink({ projectId });
        await asks("q2");
        assert.deepEqual(
            (await get()).steps.map(({ answer }) => answer.text),
            ["buy", "warranty"],
        );
    },
);

test("a question someone began to answer stays when an earlier answer changes", { skip }, async () => {
    const { projectId, mine, answer, asks, acts, until } = await setUp();
    await answer("need", "buy");
    await asks("q1");
    await mine.keep({ projectId, questionId: "q1", locale, value: "half an ans", answer: null });
    acts.nextStep = async () => found("other", { title: "New" });
    const changed = { text: "lease", value: "lease" };
    await mine.keep({ projectId, questionId: "need", locale, value: "lease", answer: changed });
    await mine.rethink({ projectId });
    const now = await until(({ title }) => title === "New");
    assert.deepEqual([now.question.id, now.typed.q1.value], ["q1", "half an ans"]);
});

test("two questions with the same id are told apart", { skip }, async () => {
    const { answer, asks, acts } = await setUp();
    acts.nextStep = async () => found("need");
    await answer("need", "trucks");
    await asks("need-2");
});

test("what is said answers, corrects and adds, and the question on screen stays", { skip }, async () => {
    const { projectId, mine, answer, asks, until, acts, calls } = await setUp();
    const say = (text) => mine.say({ projectId, locale, text });
    const replied = (count) =>
        until(
            ({ remarks, thinking }) =>
                !thinking && remarks.length === count && remarks.every(({ status }) => status !== "reading"),
        );
    await answer("need", "500 trucks");
    await asks("q1");
    const sent = await say("Every truck needs a GPS");
    assert.deepEqual([sent.remarks[0].status, sent.question.id], ["reading", "q1"]);
    const noted = await replied(1);
    assert.deepEqual([noted.remarks[0].reply, noted.question.id, noted.steps.length], ["Noted.", "q1", 1]);

    const to = (questionId, text) => ({ questionId, answer: { text, value: text } });
    acts.listen = async () => ({
        answers: [to("need", "60 trucks"), to("q1", "north")],
        noted: false,
        reply: "Done.",
    });
    await say("60, and in the north");
    const after = await until(
        ({ question, remarks }) => question?.id === "q2" && remarks[1]?.status === "done",
    );
    assert.deepEqual(after.remarks[1].changed, ["need", "q1"]);
    assert.deepEqual(
        after.steps.map(({ answer }) => answer.text),
        ["60 trucks", "north"],
    );
    assert.deepEqual(calls.nextStep.at(-1).remarks, ["Every truck needs a GPS"]);

    const before = calls.nextStep.length;
    acts.listen = async () => ({ answers: [], noted: false, reply: "It is your guarantee." });
    await say("Why?");
    await replied(3);
    assert.equal(calls.nextStep.length, before, "a mere question has nothing thought through again");
});

test("asked to write now, it asks nothing more and writes", { skip }, async () => {
    const { projectId, mine, answer, asks, until, acts, calls } = await setUp();
    await answer("need", "500 trucks");
    await asks("q1");
    acts.listen = async () => ({ answers: [], noted: false, reply: "I write it.", enough: true });
    acts.nextStep = async ({ enough }) => found(enough ? null : "q2");
    await mine.say({ projectId, locale, text: "That is enough, write it now" });
    const now = await until(({ draft }) => draft !== null);
    assert.equal(now.question, null);
    assert.equal(calls.write.length, 1, "long before there are as many answers as a draft usually takes");
});

test("what couldn't be read is kept for the document", { skip }, async () => {
    const { projectId, mine, answer, asks, until, acts, calls } = await setUp();
    await answer("need", "500 trucks");
    await asks("q1");
    acts.listen = async () => {
        throw new Error("down");
    };
    await mine.say({ projectId, locale, text: "Only new trucks" });
    const now = await until(({ remarks }) => remarks[0].status === "failed");
    assert.equal(now.question.id, "q1");
    await until(() => calls.nextStep.at(-1).remarks.length === 1);
});

test(
    "look-ups are shown as they are made, and a document to change is offered with the question",
    { skip },
    async () => {
        const { projectId, answer, until, acts, calls, mine } = await setUp();
        let go;
        const offer = {
            type: "open",
            document: { id: "d1", title: "Old", kind: "cdc", project: { id: projectId, name: "Sahara" } },
            prompt: "Make it 60",
            reason: "It exists.",
        };
        const step = { id: "step-1", type: "search", query: "trucks" };
        const places = [{ title: "Old", href: `document:${projectId}/d1` }];
        acts.nextStep = async (_, { onStep }) => {
            onStep({ ...step, found: null });
            await new Promise((resolve) => (go = resolve));
            onStep({ ...step, found: places });
            return { ...found("q1"), offer };
        };
        await answer("need", "500 trucks");
        await until(({ thinking, lookUps }) => thinking && lookUps[0]?.found === null);
        go();
        const now = await until(({ question }) => question?.id === "q1");
        assert.deepEqual([now.lookUps, now.offer], [[{ ...step, found: places }], offer]);

        acts.nextStep = async () => found("q2");
        await answer("q1", "north");
        const after = await until(({ question }) => question?.id === "q2");
        assert.deepEqual([after.lookUps, after.offer], [[], null]);
        assert.deepEqual(calls.nextStep.at(-1).offered, ["d1"]);

        acts.listen = async (_, { onStep }) => {
            onStep({ ...step, found: places });
            return { answers: [], noted: false, reply: "Open it.", offer };
        };
        await mine.say({ projectId, locale, text: "I want to change the old one" });
        const said = await until(({ remarks }) => remarks[0]?.status === "done");
        assert.deepEqual([said.remarks[0].lookUps.length, said.remarks[0].offer], [1, offer]);
    },
);

test("an answer that says nothing comes back with its words, and why", { skip }, async () => {
    const { answer, until, asks, acts, calls } = await setUp();
    const note = "One sentence on what you buy is enough.";
    acts.nextStep = async () => found(null, { kind: null, needs: [], again: { questionId: "need", note } });
    await answer("need", "not sure");
    const back = await until(({ question }) => question?.id === "need");
    assert.deepEqual([back.steps, back.note, back.typed.need.value], [[], note, "not sure"]);

    acts.nextStep = async () => found("q1");
    await answer("need", "500 trucks");
    const { note: gone, steps } = await asks("q1");
    assert.deepEqual([gone, steps.length], [null, 1]);
    assert.deepEqual(calls.nextStep.at(-1).kept, ["need"]);
});

test("files are what all of them are, or it is for the person to say", { skip }, async () => {
    const { projectId, caller, upload, acts } = await setUp();
    acts.sortFile = async ({ name }) => {
        if (name === "broken.md") throw new Error("down");
        return name === "notes.md" ? "material" : "document";
    };
    const sort = (...names) =>
        caller(amina).interviews.sortFiles({
            projectId,
            locale,
            said: "",
            files: names.map((name) => upload(amina, "x", name)).map(({ key, name }) => ({ key, name })),
        });
    assert.equal(await sort("a.md", "b.md"), "document");
    assert.equal(await sort("a.md", "notes.md"), "unsure");
    assert.equal(await sort("broken.md"), "unsure");
});

test("a file becomes a document as it is, once, however often it is asked for", { skip }, async () => {
    const { projectId, caller, upload, acts } = await setUp();
    let reads = 0;
    acts.importFile = async ({ bytes }) => {
        reads++;
        await sleep(50);
        return { title: "Old PRD", kind: "prd", markdown: Buffer.from(bytes).toString(), incomplete: null };
    };
    const api = caller(amina);
    const { key, name } = upload(amina, "# Old PRD\n\nText", "old.md");
    const ask = () => api.interviews.importFile({ projectId, locale, file: { key, name } });
    const [one, two] = await Promise.all([ask(), ask()]);
    assert.deepEqual([one.id, reads], [two.id, 1]);
    const document = await api.documents.get({ id: one.id });
    assert.deepEqual(
        [document.title, document.kind, document.status, document.markdown, document.versions.length],
        ["Old PRD", "prd", "draft", "# Old PRD\n\nText", 1],
    );
    const { entries } = await api.logs.list({});
    assert.ok(entries.some(({ action, subject }) => action === "document.created" && subject === "Old PRD"));
    await assert.rejects(
        caller(karim).interviews.importFile({ projectId, locale, file: { key, name } }),
        { code: "NOT_FOUND" },
        "someone else's upload",
    );

    acts.importFile = async () => {
        throw new UnreadableFileError("locked");
    };
    const locked = upload(amina, "x", "locked.pdf");
    const file = { key: locked.key, name: locked.name };
    await assert.rejects(api.interviews.importFile({ projectId, locale, file }), {
        code: "UNPROCESSABLE_CONTENT",
    });
});

/** Answers until there is enough for a draft. */
async function answerEight({ answer, asks }) {
    await answer("need", "a0");
    for (let count = 1; count < 8; count++) {
        await asks(`q${count}`);
        await answer(`q${count}`, `a${count}`);
    }
    await asks("q8");
}

test(
    "the draft is written behind the questions, one at a time, and the last state wins",
    { skip },
    async () => {
        const flow = await setUp();
        const { projectId, mine, until, acts, calls } = flow;
        let writing = 0;
        let most = 0;
        const slow = held();
        const write = acts.write;
        acts.write = async (...args) => {
            most = Math.max(most, ++writing);
            args[1].onSection({ id: "s", heading: "Purpose", markdown: "first" });
            if (calls.write.length === 1) await slow.promise;
            writing--;
            return write(...args);
        };
        await answerEight(flow);
        await until(({ draft }) => draft?.[0].markdown === "first", "the sections never showed");
        for (const text of ["b", "bo", "bot", "both"])
            await mine.keep({
                projectId,
                questionId: "need",
                locale,
                value: text,
                answer: { text, value: text },
            });
        slow.release();
        await until(
            ({ draft }) => draft?.[0].markdown.startsWith("both a1"),
            "the latest answers never showed",
        );
        assert.equal(most, 1);
        assert.equal(calls.write.length, 2, "not one draft for each key");
        assert.equal(calls.write[1].previous[0].markdown.startsWith("a0 a1"), true);

        const { id, title } = await mine.finish({ projectId });
        assert.equal(calls.write.length, 2, "a draft that is up to date is used as it is");
        const { documents } = flow.caller(amina);
        assert.match((await documents.get({ id })).markdown, /^# Fleet\n\n## 1\. Purpose\n\nboth a1/);
        assert.equal(title, "Fleet");
        const project = await flow.caller(amina).projects.get({ id: projectId });
        assert.deepEqual([project.interviews, project.documents.length], [[], 1]);
        const [{ due }] = await db.query(
            `SELECT "reviewDueAt" IS NOT NULL OR "reviewedRevision" IS NOT NULL AS "due" FROM "document" WHERE "id" = $1`,
            [id],
        );
        assert.ok(due, "its review was not asked for");
    },
);

test("finishing writes the draft it lacks, and loses nothing when that fails", { skip }, async () => {
    const { projectId, mine, answer, asks, acts, get } = await setUp();
    await assert.rejects(mine.finish({ projectId }), { code: "PRECONDITION_FAILED" });
    await answer("need", "trucks");
    await asks("q1");
    const write = acts.write;
    acts.write = async () => {
        throw new Error("down");
    };
    await assert.rejects(mine.finish({ projectId }), { code: "INTERNAL_SERVER_ERROR" });
    assert.equal((await get()).steps.length, 1);
    acts.write = write;
    assert.equal((await mine.finish({ projectId })).title, "Fleet");
});

test("files at the start are read once and answer what they can in one go", { skip }, async () => {
    const { projectId, mine, upload, until, calls, caller } = await setUp({
        answerFrom: async ({ question }) =>
            ["need", "q1"].includes(question.id) ? { text: `${question.id} read`, value: "read" } : null,
    });
    const file = upload(amina, "We buy 500 trucks");
    const reading = await mine.attach({
        projectId,
        locale,
        files: [file, upload(amina, "We buy 500 trucks", "copy.md")],
    });
    assert.deepEqual(reading.reading, ["brief.md", "copy.md"]);
    const now = await until(({ question, reading }) => question?.id === "q2" && !reading.length);
    assert.deepEqual(
        now.steps.map(({ answer, source }) => [answer.text, source]),
        [
            ["need read", "brief.md, copy.md"],
            ["q1 read", "brief.md, copy.md"],
        ],
    );
    assert.equal(calls.readFile.length, 1, "the same bytes were read twice");
    assert.deepEqual(
        calls.nextStep[0].files.map(({ markdown }) => markdown),
        ["We buy 500 trucks"],
    );
    const looked = await mine.look({
        projectId,
        questionId: "need",
        files: [upload(amina, "We buy 500 trucks", "again.md")],
    });
    assert.equal(looked.answer.text, "need read");
    assert.equal(calls.readFile.length, 1);
    assert.equal(calls.answerFrom.at(-1).files.length, 1);
    assert.ok(caller);
});

test("an entry of the knowledge base can be searched for the answer to a question", { skip }, async () => {
    const {
        projectId,
        mine,
        caller,
        calls,
        answer: reply,
        asks,
    } = await setUp({
        answerFrom: async ({ files }) => ({ text: files[0].markdown, value: files[0].markdown }),
    });
    await reply("need", "Trucks");
    await asks("q1");
    const { id } = await caller(amina).knowledge.addNote({
        title: "Fleet rules",
        markdown: "Trucks last 8 years.",
    });
    const look = (entry) => mine.look({ projectId, questionId: "q1", entry });
    const { answer } = await look({ origin: "company", id });
    assert.equal(answer.text, "Trucks last 8 years.");
    assert.equal(calls.readFile.length, 0);

    const [own] = (await caller(amina).knowledge.entries({ locale })).entries;
    await look({ origin: "ouvrage", id: own.id });
    assert.equal(calls.answerFrom.at(-1).files[0].name, own.title);

    await assert.rejects(look({ origin: "company", id: randomUUID() }), { code: "NOT_FOUND" });
    const { id: theirs } = await caller(outsider, otherId).knowledge.addNote({
        title: "Secret",
        markdown: "Secret.",
    });
    await assert.rejects(look({ origin: "company", id: theirs }), { code: "NOT_FOUND" });
});

test("a file that can't be read is named, and the question is still there", { skip }, async () => {
    const { projectId, mine, upload, until, acts } = await setUp();
    acts.readFile = async () => {
        throw new Error("unreadable");
    };
    await mine.attach({ projectId, locale, files: [upload(amina, "x")] });
    const now = await until(({ unread }) => unread.length);
    assert.deepEqual([now.unread, now.question.id, now.reading], [["brief.md"], "need", []]);
    await assert.rejects(mine.look({ projectId, questionId: "need", files: [upload(amina, "y")] }), {
        code: "UNPROCESSABLE_CONTENT",
    });
});

test("a file someone else uploaded is refused", { skip }, async () => {
    const { projectId, mine, upload, answer, asks, acts, calls } = await setUp();
    const theirs = upload(karim, "secret");
    const refused = { code: "NOT_FOUND" };
    await assert.rejects(mine.attach({ projectId, locale, files: [theirs] }), refused);
    await assert.rejects(mine.look({ projectId, questionId: "need", files: [theirs] }), refused);
    await assert.rejects(mine.attach({ projectId, locale, files: [{ name: "brief.md", size: 1 }] }), {
        code: "BAD_REQUEST",
    });
    acts.nextStep = async () => found(question("annex", { type: "files", accept: [".md"] }));
    await answer("need", "trucks");
    await asks("annex");
    const give = (file) => ({
        projectId,
        questionId: "annex",
        locale,
        answer: { text: file.name, value: [file] },
    });
    await assert.rejects(mine.answer(give(theirs)), refused);
    await assert.rejects(mine.keep({ ...give(theirs), value: [theirs] }), refused);
    acts.nextStep = async () => found("q2");
    await mine.answer(give(upload(amina, "The depots")));
    await asks("q2");
    assert.equal(calls.nextStep.at(-1).files[0].markdown, "The depots");
});

const questionsOf = async (api, projectId, mine) =>
    (await api.projects.get({ id: projectId })).questions.filter((question) => question.mine === mine);

test(
    "a colleague finds the question in the project, answers it, and the interview goes on",
    { skip },
    async () => {
        const { projectId, mine, caller, answer, asks, until, emails, calls } = await setUp();
        await answer("need", "trucks");
        await asks("q1");
        await mine.assign({ projectId, questionId: "q1", emails: [emailOf(karim), emailOf(lina)] });
        await asks("q2");
        assert.deepEqual(emails.map(({ to }) => to).sort(), [emailOf(karim), emailOf(lina)].sort());
        assert.match(emails[0].subject, /has a question for you/);

        const [sent] = await questionsOf(caller(karim), projectId, true);
        assert.deepEqual([sent.prompt, sent.from.email, sent.title], ["q1?", emailOf(amina), "Fleet"]);
        assert.ok(emails[0].html.includes(`/app/projects/${projectId}/answer/${sent.id}`));
        assert.equal((await questionsOf(caller(amina), projectId, false)).length, 1);
        assert.equal((await questionsOf(caller(amina), projectId, true)).length, 0);
        const onOverview = async (who) =>
            (await caller(who).overview.get()).questions.filter(({ project }) => project.id === projectId);
        assert.deepEqual(
            (await onOverview(karim)).map(({ id, from }) => [id, from.email]),
            [[sent.id, emailOf(amina)]],
        );
        assert.deepEqual([await onOverview(amina), await onOverview(stranger)], [[], []]);

        const ask = { projectId, id: sent.id };
        const theirs = caller(karim).interviews;
        await theirs.keepReply({ ...ask, value: "half" });
        const open = await theirs.sent(ask);
        assert.deepEqual(
            [open.status, open.typed.value, open.project.name, open.kind],
            ["open", "half", "Sahara", "cdc"],
        );
        assert.equal((await caller(lina).interviews.sent(ask)).typed, null, "each has their own");

        const reply = (who, text) => caller(who).interviews.reply({ ...ask, answer: { text, value: text } });
        const before = calls.nextStep.length;
        const [first, second] = await Promise.all([reply(karim, "by Karim"), reply(lina, "by Lina")]);
        assert.deepEqual(
            [first.status, second.status].sort(),
            ["answered", "replied"],
            "two answers settled it",
        );
        const now = await until(({ steps }) => steps[1].status === "answered");
        assert.equal(now.steps[1].assignees.length, 1);
        assert.equal(now.question.id, "q2", "the question on screen stays");
        for (let tries = 0; tries < 100 && calls.nextStep.length === before; tries++) await sleep(20);
        assert.equal(calls.nextStep.length, before + 1);
        assert.equal((await questionsOf(caller(lina), projectId, true)).length, 0);
        assert.equal((await questionsOf(caller(amina), projectId, false)).length, 0);
    },
);

test("an answer from a colleague survives the thought under way", { skip }, async () => {
    const { projectId, mine, caller, answer, asks, acts, until, calls } = await setUp();
    await answer("need", "trucks");
    await asks("q1");
    const slow = held();
    acts.nextStep = async ({ asked }) => {
        if (asked.length === 2 && !asked[1].answer) await slow.promise;
        return found("q2", { title: asked[1]?.answer ? "Complete" : "Partial" });
    };
    await mine.assign({ projectId, questionId: "q1", emails: [emailOf(karim)] });
    const [sent] = await questionsOf(caller(karim), projectId, true);
    await until(() => calls.nextStep.length === 2, "the thought never began");
    const before = calls.nextStep.length;
    await caller(karim).interviews.reply({
        projectId,
        id: sent.id,
        answer: { text: "mine", value: "mine" },
    });
    slow.release();
    const now = await until(({ title }) => title === "Complete");
    assert.equal(now.question.id, "q2");
    assert.equal(calls.nextStep.length, before + 1);
});

test("colleagues can say they can't answer; the last one leaves the question open", { skip }, async () => {
    const { projectId, mine, caller, answer, asks, get } = await setUp();
    await answer("need", "trucks");
    await asks("q1");
    await mine.assign({ projectId, questionId: "q1", emails: [emailOf(karim), emailOf(lina)] });
    const [sent] = await questionsOf(caller(karim), projectId, true);
    const ask = { projectId, id: sent.id };
    assert.equal((await caller(karim).interviews.decline(ask)).status, "declined");
    assert.deepEqual(
        (await get()).steps[1].assignees.map(({ email }) => email),
        [emailOf(lina)],
    );
    await caller(lina).interviews.decline(ask);
    const [, step] = (await get()).steps;
    assert.deepEqual([step.status, step.declined.length], ["skipped", 2]);
    await answer("q1", "myself");
    await assert.rejects(caller(lina).interviews.sent(ask), { code: "NOT_FOUND" });
});

test("nobody outside the project or the workspace gets near a question", { skip }, async () => {
    const { projectId, mine, caller, answer, asks } = await setUp();
    await answer("need", "trucks");
    await asks("q1");
    const refused = { code: "NOT_FOUND" };
    await assert.rejects(mine.assign({ projectId, questionId: "q1", emails: [emailOf(stranger)] }), {
        code: "BAD_REQUEST",
    });
    await mine.assign({ projectId, questionId: "q1", emails: [emailOf(karim)] });
    const [sent] = await questionsOf(caller(karim), projectId, true);
    const ask = { projectId, id: sent.id };
    const given = { ...ask, answer: { text: "x", value: "x" } };
    // Lina works on the project, but wasn't asked.
    for (const who of [caller(stranger), caller(lina), caller(outsider, otherId)]) {
        await assert.rejects(who.interviews.sent(ask), refused);
        await assert.rejects(who.interviews.reply(given), refused);
        await assert.rejects(who.interviews.decline(ask), refused);
    }
    await assert.rejects(caller(outsider, otherId).interviews.get({ projectId, locale }), refused);
    await assert.rejects(caller(outsider).interviews.get({ projectId, locale }), { code: "FORBIDDEN" });
    await db.query(`DELETE FROM "project_member" WHERE "projectId" = $1 AND "userId" = $2`, [
        projectId,
        karim,
    ]);
    await assert.rejects(caller(karim).interviews.reply(given), refused);
});

test("a project lists what the review found in its documents until they are settled", { skip }, async () => {
    const { projectId, mine, caller, answer, asks } = await setUp({
        nextStep: async () => found("q1", { title: "A title of its own" }),
    });
    await answer("need", "trucks");
    await asks("q1");
    const { id } = await mine.finish({ projectId });
    await db.query(
        `INSERT INTO "document_issue" ("documentId", "category", "quote", "section", "summary", "explanation")
         VALUES ($1, 'missing', NULL, '1. Purpose', 'No dates', 'There are none.')`,
        [id],
    );
    const { documents } = caller(amina);
    await documents.setStatus({ id, status: "review" });
    const open = async () => (await caller(karim).projects.get({ id: projectId })).openIssues;
    assert.deepEqual(
        (await open()).map(({ summary, section, document }) => [summary, section, document.id]),
        [["No dates", "1. Purpose", id]],
    );
    await db.query(`UPDATE "document_issue" SET "dismissed" = true WHERE "documentId" = $1`, [id]);
    assert.deepEqual(await open(), []);
});

test("a document takes the questions left with it, and its colleagues still answer", { skip }, async () => {
    const { projectId, mine, caller, answer, asks, calls, emails } = await setUp();
    await answer("need", "trucks");
    await asks("q1");
    await mine.assign({ projectId, questionId: "q1", emails: [emailOf(karim)] });
    await asks("q2");
    await mine.keep({ projectId, questionId: "q2", locale, value: "half", answer: null });
    const { id: documentId } = await mine.finish({ projectId });
    assert.equal((await mine.finish({ projectId })).id, documentId, "finishing again gives the same one");
    assert.equal((await mine.get({ projectId, locale })).documentId, documentId);
    await assert.rejects(answer("q2", "late"), { code: "CONFLICT" });
    assert.deepEqual((await caller(amina).projects.get({ id: projectId })).interviews, []);

    const { questions } = caller(karim);
    const brief = (list) => list.map(({ question, status, answer }) => [question.id, status, answer?.text]);
    const left = await questions.list({ documentId });
    assert.deepEqual(brief(left), [
        ["q2", "open", undefined],
        ["q1", "waiting", undefined],
    ]);
    assert.equal(left[0].typed.value, "half", "what was typed is still there");

    const [sent] = await questionsOf(caller(karim), projectId, true);
    assert.equal(sent.documentId, documentId);
    const asked = calls.nextStep.length;
    await caller(karim).interviews.reply({ projectId, id: sent.id, answer: { text: "48 h", value: "48 h" } });
    assert.deepEqual(brief(await questions.list({ documentId })), [
        ["q2", "open", undefined],
        ["q1", "answered", "48 h"],
    ]);
    assert.deepEqual(brief(await questions.drop({ documentId, questionId: "q1" })), [
        ["q2", "open", undefined],
    ]);

    const before = emails.length;
    await questions.send({ documentId, questionId: "q2", emails: [emailOf(lina)] });
    assert.equal(emails.length, before + 1);
    const [theirs] = await questionsOf(caller(lina), projectId, true);
    assert.equal(theirs.from.email, emailOf(karim), "whoever sends it asks");
    const answered = await questions.answer({
        documentId,
        questionId: "q2",
        answer: { text: "Two", value: "Two" },
    });
    assert.deepEqual(brief(answered), [["q2", "answered", "Two"]]);
    assert.deepEqual(await questions.drop({ documentId, questionId: "q2" }), []);
    assert.equal(calls.nextStep.length, asked, "nothing more is asked by itself");
    await assert.rejects(caller(outsider, otherId).questions.list({ documentId }), { code: "NOT_FOUND" });
    await assert.rejects(questions.drop({ documentId, questionId: "q2" }), { code: "NOT_FOUND" });
});

test("leaving makes a document of the draft, and of nothing less", { skip }, async () => {
    const flow = await setUp();
    const { projectId, mine, caller, answer, asks, until } = flow;
    const documents = async () => (await caller(amina).projects.get({ id: projectId })).documents;
    await answer("need", "trucks");
    await asks("q1");
    await mine.leave({ projectId });
    await sleep(100);
    assert.deepEqual(
        [(await documents()).length, (await mine.get({ projectId, locale })).documentId],
        [0, null],
    );
    await answerEight(flow);
    await until(({ draft }) => draft, "there was never a draft");
    await mine.leave({ projectId });
    const { documentId } = await until((now) => now.documentId, "it never became a document");
    assert.deepEqual(
        (await documents()).map(({ id, status }) => [id, status]),
        [[documentId, "draft"]],
    );
});

test("the assistant works on the questions of the document, which go when it does", { skip }, async () => {
    const { projectId, mine, caller, answer, asks, acts, calls } = await setUp();
    await answer("need", "trucks");
    await asks("q1");
    const { id } = await mine.finish({ projectId });
    const { documents, questions } = caller(amina);
    const ask = async (more = {}) => {
        const input = { id, text: "x", quote: null, section: null, locale, ...more };
        let last;
        for await (const event of await documents.ask(input)) last = event;
        return last.message;
    };
    const ids = async () =>
        (await questions.list({ documentId: id })).map(({ question, status }) => [question.id, status]);
    const reply = {
        text: "Done.",
        edits: [],
        offers: [],
        comparison: null,
        issues: { found: [], cleared: [] },
        asked: [],
        settled: [],
    };
    const edit = { section: "Purpose", before: "", after: "48 h" };

    acts.assist = async () => ({ ...reply, asked: [question("place"), question("price")] });
    assert.deepEqual((await ask()).asked, ["place?", "price?"]);
    assert.deepEqual(await ids(), [
        ["q1", "open"],
        ["place", "open"],
        ["price", "open"],
    ]);

    acts.assist = async (_, { onEdit }) => {
        onEdit(edit);
        return {
            ...reply,
            settled: [
                { id: "place", answer: { text: "Blida", value: "Blida" } },
                { id: "q1", answer: null },
                { id: "unknown", answer: null },
            ],
        };
    };
    await ask();
    assert.deepEqual(await ids(), [["price", "open"]], "settled, dropped, and one that is gone ignored");
    assert.deepEqual(
        calls.assist.at(-1).questions.map(({ question }) => question.id),
        ["q1", "place", "price"],
    );

    await questions.answer({ documentId: id, questionId: "price", answer: { text: "9", value: "9" } });
    acts.assist = async () => reply;
    await ask({ answered: "price" });
    assert.deepEqual(await ids(), [["price", "answered"]], "nothing went in the text");
    acts.assist = async (_, { onEdit }) => (onEdit(edit), reply);
    await ask({ answered: "price" });
    assert.deepEqual(await ids(), []);

    await documents.remove({ id });
    const [{ count }] = await db.query(
        `SELECT count(*)::int AS "count" FROM "interview" WHERE "state" ->> 'documentId' = $1`,
        [id],
    );
    assert.equal(count, 0);
});

test("without the agent there is no interview", { skip }, async () => {
    const { projectId } = await setUp();
    const off = createCallerFactory(appRouter)({
        db,
        session: {
            user: { id: amina, email: emailOf(amina), name: amina },
            activeOrganizationId: organizationId,
        },
        storage: {},
        agent: { configured: () => false },
    });
    await assert.rejects(off.interviews.get({ projectId, locale }), { code: "PRECONDITION_FAILED" });
});
