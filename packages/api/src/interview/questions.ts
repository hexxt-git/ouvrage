import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import type { QuestionChanges } from "@ouvrage/agent";
import type {
    Answer,
    DocumentKind,
    DocumentQuestion,
    Locale,
    Person,
    ProjectDetails,
    Question,
    TypedAnswer,
} from "@ouvrage/shared";
import { projectInterviews, type InterviewKey } from "../store/interviews.js";
import { heldByAgent, sendQuestion } from "./agent.js";
import { unknownQuestion } from "./desk.js";
import { checkAnswerFiles } from "./files.js";
import {
    addQuestion,
    close,
    keepTyped,
    newState,
    pending,
    questionOf,
    settle,
    stepOf,
    toRead,
} from "./state.js";
import type { State } from "./state.js";
import { changeOwn, changeStored, type Desk } from "./stored.js";
import { think } from "./thinking.js";

export type QuestionedDocument = { id: string; title: string; kind: DocumentKind };

/** The interview a document came from, whoever held it, or the one its later questions began. */
async function interviewOf(
    { db, organizationId }: Pick<Desk, "db" | "organizationId">,
    projectId: string,
    documentId: string,
): Promise<{ key: InterviewKey; state: State } | undefined> {
    const all = await projectInterviews<State>(db, organizationId, projectId);
    const found = all.find(({ state }) => state.heldBy === "agent" && state.documentId === documentId);
    return (
        found && {
            key: { organizationId, userId: found.userId, projectId, interviewId: found.interviewId },
            state: found.state,
        }
    );
}

/** What is still to be found out for a document, and the answers its text doesn't have yet. */
export async function documentQuestions(
    desk: Pick<Desk, "db" | "organizationId">,
    projectId: string,
    documentId: string,
): Promise<DocumentQuestion[]> {
    const found = await interviewOf(desk, projectId, documentId);
    return found ? pending(found.state) : [];
}

/** The questions of one document, which anyone in the workspace may answer. In a demo no file is read. */
export function questionsOf(
    desk: Desk & { member: { demo: boolean } },
    project: ProjectDetails,
    document: QuestionedDocument,
) {
    const { db, member } = desk;

    async function change(questionId: string, act: (state: State) => void, quiet = false) {
        const found = await interviewOf(desk, project.id, document.id);
        if (!found) throw unknownQuestion();
        const state = await changeStored(
            db,
            found.key,
            found.state.id,
            (state) => {
                if (!questionOf(state, questionId)) throw unknownQuestion();
                act(state);
            },
            quiet,
        );
        if (!state) throw unknownQuestion();
        return { key: found.key, state, questions: pending(state) };
    }

    const questions = {
        keep: async (questionId: string, typed: TypedAnswer) =>
            (await change(questionId, (state) => keepTyped(state, questionId, typed, null), true)).questions,

        async answer(questionId: string, answer: Answer, source: string | null) {
            const found = await interviewOf(desk, project.id, document.id);
            const question = found && questionOf(found.state, questionId);
            if (!question) throw unknownQuestion();
            const files = member.demo ? [] : await checkAnswerFiles(desk, found.state, question, answer);
            const { key, questions } = await change(questionId, (state) => {
                settle(state, questionId, { status: "answered", answer, source });
                stepOf(state, questionId)!.late = true;
                toRead(state, files, false);
            });
            if (files.length) think(desk, key);
            return questions;
        },

        /** Its answer is in the text now, or isn't wanted there. */
        added: async (questionId: string) =>
            (await change(questionId, (state) => void delete stepOf(state, questionId)?.late)).questions,

        /** It isn't worth asking any more. */
        drop: async (questionId: string) =>
            (
                await change(questionId, (state) => {
                    if (state.question?.id === questionId) state.question = null;
                    state.steps = state.steps.filter(({ question }) => question.id !== questionId);
                    delete state.typed[questionId];
                })
            ).questions,

        async send(questionId: string, people: Person[]) {
            const id = randomUUID();
            const { state, questions } = await change(questionId, (state) =>
                settle(state, questionId, {
                    status: "assigned",
                    assignees: people,
                    sent: {
                        id,
                        at: new Date().toISOString(),
                        settledAt: null,
                        asked: people.map(({ email }) => email),
                        by: { name: desk.session.user.name, email: desk.session.user.email },
                    },
                }),
            );
            if (member.demo) return questions;
            sendQuestion(desk, people, {
                locale: state.locale,
                project,
                prompt: questionOf(state, questionId)!.prompt,
                id,
            });
            return questions;
        },

        /** What files, or one entry of the knowledge base, say to it; left to the person to send. */
        async look(questionId: string, where: Parameters<ReturnType<typeof heldByAgent>["look"]>[1]) {
            const found = await interviewOf(desk, project.id, document.id);
            if (!found) throw unknownQuestion();
            if (member.demo) return { answer: null };
            const { userId, interviewId } = found.key;
            return heldByAgent(desk, project, interviewId, userId).look(questionId, where);
        },

        /** Adds questions to the list, beginning it for a document that never had any. */
        async ask(questions: Question[], locale: Locale) {
            const found = await interviewOf(desk, project.id, document.id);
            const add = (state: State) => questions.forEach((question) => addQuestion(state, question));
            if (found) {
                const state = await changeStored(db, found.key, found.state.id, add);
                if (state) return pending(state);
            }
            const key = {
                organizationId: desk.organizationId,
                userId: desk.userId,
                projectId: project.id,
                interviewId: randomUUID(),
            };
            const state = await changeOwn(db, key, locale, (state) => {
                if (state.documentId) throw new TRPCError({ code: "CONFLICT" });
                const begun = {
                    ...newState(locale),
                    title: document.title,
                    kind: document.kind,
                    question: null,
                };
                close(begun, document.id);
                add(begun);
                return begun;
            });
            return pending(state);
        },

        /**
         * What a run of the assistant did to the list. `worked`: it proposed edits, so the answers it took, and the
         * one it was sent for, are on their way into the text.
         */
        async follow(
            { asked, settled }: QuestionChanges,
            { answered, worked, locale }: { answered?: string; worked: boolean; locale: Locale },
        ) {
            // One may have been settled or dropped by someone else in the meantime.
            const unlessGone = (change: Promise<unknown>) =>
                change.catch((error: unknown) => {
                    if (!(error instanceof TRPCError && error.code === "NOT_FOUND")) throw error;
                });
            for (const { id, answer } of settled) {
                await unlessGone(answer ? questions.answer(id, answer, null) : questions.drop(id));
                if (answer && worked) await unlessGone(questions.added(id));
            }
            if (answered && worked && !settled.some(({ id }) => id === answered))
                await unlessGone(questions.added(answered));
            if (asked.length) await questions.ask(asked, locale);
        },
    };
    return questions;
}
