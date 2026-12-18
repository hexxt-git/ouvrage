import { randomUUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { TRPCError } from "@trpc/server";
import type { Answer, Interview, Locale, Person, ProjectDetails } from "@ouvrage/shared";
import { runAgent } from "../agent-runs.js";
import { questionEmail } from "../emails.js";
import { publicUrl } from "../env.js";
import { logger } from "../logger.js";
import { scheduleReview } from "../review.js";
import { deleteInterview, lockInterview } from "../store/interviews.js";
import { unknownQuestion, type HeldInterview } from "./desk.js";
import { keepDocument } from "./document.js";
import { draftSoon, resumeDraft, soFar, writeDraft } from "./drafting.js";
import { checkAnswerFiles, checkFiles, entryText, readUploads, textsOf } from "./files.js";
import {
    hasChanged,
    isSettled,
    keepTyped,
    newState,
    owe,
    questionOf,
    readState,
    settle,
    speak,
    stepOf,
    toRead,
    type GivenUpload,
    type State,
    type StoredStep,
} from "./state.js";
import { changeOwn, idOf, loadState, tell, type Desk } from "./stored.js";
import { think, THINK_AT_MOST_MS } from "./thinking.js";

/** Less than the proxy in front of the server waits for an answer. */
const FINISH_WAIT_MS = 45_000;

/** The interview the agent holds. Its calls to the model are in `thinking.ts` and `drafting.ts`. */
export function heldByAgent(desk: Desk, project: ProjectDetails, interviewId: string): HeldInterview {
    const { db, organizationId, userId } = desk;
    const key = { organizationId, userId, projectId: project.id, interviewId };
    if (!desk.agent.configured())
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The agent is not configured." });
    const read = (state: State): Interview =>
        readState(state, idOf(key), { id: project.id, name: project.name, people: project.people });

    const changeQuestion = (
        questionId: string,
        act: (state: State) => void,
        { locale = "fr", quiet }: { locale?: Locale; quiet?: boolean } = {},
    ) =>
        changeOwn(
            db,
            key,
            locale,
            (state) => {
                if (!questionOf(state, questionId)) throw unknownQuestion();
                act(state);
            },
            quiet,
        );

    /** The files of an answer are checked before the change, which holds a lock. */
    async function filesGiven(questionId: string, answer: Answer | null, locale: Locale) {
        const state = (await loadState(db, key)) ?? newState(locale);
        const question = questionOf(state, questionId);
        if (!question) throw unknownQuestion();
        return checkAnswerFiles(desk, state, question, answer);
    }

    /** `wanted`: a request sent again, because its answer got lost, changes nothing. */
    async function moveOn(
        questionId: string,
        wanted: Pick<StoredStep, "status"> & Partial<Pick<StoredStep, "answer" | "assignees">>,
        act: (state: State) => void,
        locale?: Locale,
    ) {
        const stored = await loadState(db, key);
        const step = stored && stepOf(stored, questionId);
        if (step && isSettled(step, wanted)) {
            think(desk, key);
            return { again: true, interview: read(stored) };
        }
        const state = await changeQuestion(
            questionId,
            (state) => {
                act(state);
                owe(state);
            },
            { locale },
        );
        think(desk, key);
        return { again: false, interview: read(state) };
    }

    /** Has them read, and answers with what they say. */
    async function readFiles(uploads: GivenUpload[], locale: Locale) {
        const sources = await readUploads(desk, project.id, uploads, locale);
        const found = uploads.flatMap(({ key, name }) => {
            const source = sources.get(key);
            return source ? [{ key, name, source, answers: null }] : [];
        });
        return { found, given: await textsOf(desk, found) };
    }

    return {
        async read(locale) {
            const state = (await loadState(db, key)) ?? newState(locale);
            speak(state, locale);
            if (state.owed || state.reading.length || state.filling) think(desk, key);
            else resumeDraft(desk, key);
            return read(state);
        },

        async keep(questionId, typed, answer, locale) {
            const files = await filesGiven(questionId, answer, locale);
            const state = await changeQuestion(
                questionId,
                (state) => {
                    speak(state, locale);
                    keepTyped(state, questionId, typed, answer);
                    toRead(state, files, false);
                },
                { locale, quiet: true },
            );
            if (files.length) think(desk, key);
            else if (answer) draftSoon(desk, key);
            return read(state);
        },

        async rethink() {
            const stored = await loadState(db, key);
            if (!stored) return read(newState("fr"));
            if (!hasChanged(stored)) return read(stored);
            const state = await changeOwn(db, key, stored.locale, owe);
            think(desk, key);
            return read(state);
        },

        async answer(questionId, answer, source, locale) {
            const files = await filesGiven(questionId, answer, locale);
            const { interview } = await moveOn(
                questionId,
                { status: "answered", answer },
                (state) => {
                    speak(state, locale);
                    settle(state, questionId, { status: "answered", answer, source });
                    toRead(state, files, false);
                },
                locale,
            );
            return interview;
        },

        async skip(questionId) {
            const { interview } = await moveOn(questionId, { status: "skipped" }, (state) =>
                settle(state, questionId, { status: "skipped" }),
            );
            return interview;
        },

        async assign(questionId, people) {
            const id = randomUUID();
            const asked = people.map(({ email }) => email);
            const sent = { id, at: new Date().toISOString(), settledAt: null, asked };
            const { again, interview: after } = await moveOn(
                questionId,
                { status: "assigned", assignees: people },
                (state) => settle(state, questionId, { status: "assigned", assignees: people, sent }),
            );
            if (again) return after;
            const { prompt } = after.steps.find(({ question }) => question.id === questionId)!.question;
            sendQuestion(desk, people, {
                locale: after.locale,
                projectName: project.name,
                prompt,
                url: `${publicUrl()}/app/projects/${encodeURIComponent(project.id)}/answer/${id}`,
            });
            return after;
        },

        async look(questionId, where) {
            const uploads = Array.isArray(where) ? await checkFiles(desk, where) : [];
            const before = (await loadState(db, key)) ?? newState("fr");
            const question = questionOf(before, questionId);
            if (!question) throw unknownQuestion();
            const { given, found } = Array.isArray(where)
                ? await readFiles(uploads, before.locale)
                : await entryText(desk, where, before.locale);
            if (!given.length)
                throw new TRPCError({
                    code: "UNPROCESSABLE_CONTENT",
                    message: "The file couldn't be read.",
                });
            const state = await changeOwn(
                db,
                key,
                before.locale,
                (now) => {
                    const known = new Set(now.files.map(({ source }) => source));
                    now.files.push(...found.filter(({ source }) => !known.has(source)));
                },
                true,
            );
            const input = await soFar(desk, key, state);
            try {
                const answer = await runAgent(desk, "answerFrom", (agent, options) =>
                    agent.answerFrom(
                        { ...input, files: given, question },
                        { ...options, signal: AbortSignal.timeout(THINK_AT_MOST_MS) },
                    ),
                );
                return { answer };
            } catch (error) {
                if (error instanceof TRPCError) throw error;
                logger.error("agent: files were not searched for an answer", { error });
                throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The agent failed." });
            }
        },

        async attach(files, locale) {
            const uploads = await checkFiles(desk, files);
            const state = await changeOwn(db, key, locale, (state) => {
                speak(state, locale);
                state.unread = [];
                toRead(state, uploads, true);
            });
            think(desk, key);
            return read(state);
        },

        async resume() {
            const state = await changeOwn(db, key, "fr", (state) => {
                if (state.stalled) owe(state);
            });
            think(desk, key);
            return read(state);
        },

        async restart() {
            return read(await changeOwn(db, key, "fr", ({ locale }) => newState(locale)));
        },

        discard: () =>
            db.transaction(async (tx) => {
                await lockInterview(tx, key);
                const state = await loadState(tx, key);
                if (!state) return;
                await deleteInterview(tx, key);
                await tell(tx, key, state);
            }),

        async finish() {
            const late = setTimeout(FINISH_WAIT_MS, "late" as const, { ref: false });
            for (;;) {
                const document = await db.transaction(async (tx) => {
                    await lockInterview(tx, key);
                    const state = await loadState(tx, key);
                    if (!state?.title || !state.kind) throw new TRPCError({ code: "PRECONDITION_FAILED" });
                    if (state.drafted !== state.revision) return null;
                    await deleteInterview(tx, key);
                    await tell(tx, key, state);
                    const { title, kind, draft } = state;
                    const kept = await keepDocument(tx, desk, project, { title, kind, draft });
                    await scheduleReview(tx, kept.id, { soon: true });
                    return kept;
                });
                if (document) return document;
                const written = writeDraft(desk, key);
                // It goes on, and may fail, after this call has given up on it.
                written.catch(() => {});
                try {
                    if ((await Promise.race([written, late])) === "late") return null;
                } catch (error) {
                    if (error instanceof TRPCError) throw error;
                    logger.error("agent: the document was not written", { error });
                    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The agent failed." });
                }
            }
        },
    };
}

/** Not awaited: the question is on the project's page whether the emails leave or not. */
function sendQuestion(
    { email, session }: Desk,
    people: Person[],
    about: { locale: Locale; projectName: string; prompt: string; url: string },
) {
    for (const person of people)
        void email
            .send(questionEmail({ ...about, to: person.email, askerName: session.user.name }))
            .catch((error: unknown) => logger.error("email: send failed", { error }));
}
