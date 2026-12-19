import { setTimeout } from "node:timers/promises";
import { TRPCError } from "@trpc/server";
import type { Interview, ProjectDetails } from "@ouvrage/shared";
import type { InterviewState, SampleInterview } from "@ouvrage/shared/sample-interview";
import { env } from "../env.js";
import type { Db } from "../store/db.js";
import {
    deleteInterview,
    demoKey,
    interviewState,
    lockInterview,
    saveInterviewState,
} from "../store/interviews.js";
import { unknownQuestion, type HeldInterview } from "./desk.js";
import { keepDocument } from "./document.js";
import { questionsOf } from "./questions.js";
import { idOf, type Desk } from "./stored.js";

/** The script answers at once; the agent doesn't. */
const pause = () => (env.NODE_ENV === "development" ? setTimeout(900 + Math.random() * 700) : undefined);

/** The scripted interview of a demo: it never calls the agent, and of files it only gets the names. */
export function heldByScript(desk: Desk, project: ProjectDetails, interviewId: string): HeldInterview {
    const { db, organizationId, userId } = desk;
    const plain = { organizationId, userId, projectId: project.id, interviewId };
    const key = demoKey(plain);
    const load = async (from: Db) =>
        desk.samples.interview(project, await interviewState<InterviewState>(from, key))!;
    const read = (interview: SampleInterview): Interview => ({ ...interview.read(), id: idOf(plain) });
    const change = (act: (interview: SampleInterview) => void) =>
        db.transaction(async (tx) => {
            await lockInterview(tx, key);
            const interview = await load(tx);
            act(interview);
            await saveInterviewState(tx, key, interview.state());
            return read(interview);
        });
    const changeQuestion = (questionId: string, act: (interview: SampleInterview) => void) =>
        change((interview) => {
            if (!interview.knows(questionId)) throw unknownQuestion();
            act(interview);
        });
    const readNow = async () => read(await load(db));

    return {
        async read(locale) {
            const interview = await load(db);
            interview.speak(locale);
            return read(interview);
        },
        keep: (questionId, typed, answer, locale) =>
            changeQuestion(questionId, (interview) => {
                interview.speak(locale);
                interview.keep(questionId, typed, answer);
            }),
        rethink: readNow,
        async answer(questionId, answer, source, locale) {
            await pause();
            return changeQuestion(questionId, (interview) => {
                interview.speak(locale);
                interview.answer(questionId, answer, source);
            });
        },
        async skip(questionId) {
            await pause();
            return changeQuestion(questionId, (interview) => interview.skip(questionId));
        },
        async assign(questionId, people) {
            await pause();
            return changeQuestion(questionId, (interview) => interview.assign(questionId, people));
        },
        async say(text, locale) {
            await pause();
            return change((interview) => {
                interview.speak(locale);
                interview.say(text);
            });
        },
        async look(questionId) {
            await pause();
            const interview = await load(db);
            if (!interview.knows(questionId)) throw unknownQuestion();
            return { answer: interview.look(questionId) };
        },
        async attach(files, locale) {
            await pause();
            return change((interview) => {
                interview.speak(locale);
                interview.attach(files);
            });
        },
        resume: readNow,
        restart: () => change((interview) => interview.restart()),
        discard: () => deleteInterview(db.manager, key),
        async leave() {
            const { title, kind, draft } = (await load(db)).read();
            if (title && kind && draft) await this.finish();
        },
        async finish() {
            await pause();
            const { kept, kind, left, typed, locale } = await db.transaction(async (tx) => {
                await lockInterview(tx, key);
                const { title, kind, draft, question, steps, ...rest } = (await load(tx)).read();
                if (!title || !kind) throw new TRPCError({ code: "PRECONDITION_FAILED" });
                await deleteInterview(tx, key);
                const open = steps.filter(({ status }) => status !== "answered");
                return {
                    ...rest,
                    kind,
                    kept: await keepDocument(tx, desk, project, { title, kind, draft }),
                    left: [...(question ? [question] : []), ...open.map(({ question }) => question)],
                };
            });
            // A sample project's documents aren't stored, and neither are their questions.
            if (left.length && !desk.samples.project(project.id)) {
                const questions = questionsOf({ ...desk, member: { demo: true } }, project, {
                    ...kept,
                    kind,
                });
                await questions.ask(left, locale);
                for (const { id } of left) if (typed[id]) await questions.keep(id, typed[id]);
            }
            return kept;
        },
    };
}
