import { Type } from "typebox";
import { defineTool } from "@earendil-works/pi-coding-agent";
import type { Answer, DocumentQuestion, Locale, Question } from "@ouvrage/shared";
import { said, trimKeys, withoutNulls } from "../library-tools.js";
import { fenced } from "../material.js";
import {
    buildQuestion,
    questionSchema,
    valueFor,
    valueForm,
    wordsFor,
    type WrittenQuestion,
} from "../questions.js";

/** What is still to be found out for a document that is already written. */
export type ListedQuestion = Pick<DocumentQuestion, "question" | "status" | "to" | "answer">;

/** What a run did to the list: nothing is changed until the caller does it. */
export type QuestionChanges = {
    asked: Question[];
    /** `answer` is null for one that no longer applies. */
    settled: { id: string; answer: Answer | null }[];
};

const ASKED_AT_MOST = 4;

export const QUESTION_RULES = `- The document has a list of open questions: facts it still lacks. People answer them there with an input made for each, send them to a colleague, or drop them.
- When facts are missing to do what was asked, or the person wants to know what is missing, call ask_questions with the few that change the document the most, instead of writing them in your reply. Never ask what the document, the list or the library already says.
- When the person, or a file they give, answers a question of the list, call settle_question with that answer, and propose the edits that put it in the text. Only with what they gave: never settle one with a guess.
- An answer marked "to put in the text" is settled already: propose its edits when asked to.`;

/** The list as the model reads it. */
export function questionsText(questions: ListedQuestion[]): string[] {
    if (!questions.length) return [];
    const lines = questions.map(({ question, status, to, answer }) => {
        const state =
            status === "answered"
                ? `answered, to put in the text: ${answer?.text ?? ""}`
                : status === "waiting"
                  ? `sent to ${to.map(({ name }) => name).join(", ")}`
                  : "open";
        return `- ${question.id}: ${question.prompt} (${state})`;
    });
    return ["", "Its open questions:", fenced("questions", lines.join("\n"))];
}

export function questionTools(
    questions: ListedQuestion[],
    locale: Locale,
    changes: QuestionChanges,
    now = new Date(),
) {
    const ask = defineTool({
        name: "ask_questions",
        label: "Ask questions",
        description:
            "Add one to four questions to the document's list. Give each the input that makes it quickest to answer.",
        parameters: Type.Object({
            questions: Type.Array(Type.Omit(questionSchema, ["need"])),
        }),
        prepareArguments: (given) => withoutNulls(trimKeys(given)),
        execute: async (_, given) => {
            const written = given.questions as Omit<WrittenQuestion, "need">[];
            if (!written.length) throw new Error("Give at least one question.");
            if (changes.asked.length + written.length > ASKED_AT_MOST)
                throw new Error(`At most ${ASKED_AT_MOST} questions: keep those that matter the most.`);
            const made: Question[] = [];
            for (const question of written)
                made.push(
                    buildQuestion(
                        { ...question, need: "" },
                        {
                            taken: [...questions.map(({ question }) => question), ...changes.asked, ...made],
                            needs: [],
                            locale,
                            now,
                        },
                    ),
                );
            changes.asked.push(...made);
            return said("They are in the list. Don't repeat them in your reply.");
        },
    });
    const settle = defineTool({
        name: "settle_question",
        label: "Settle a question",
        description:
            "Record the answer the person gave to a question of the list, or that it no longer applies.",
        parameters: Type.Object({
            id: Type.String({ description: "The id of the question, from the list." }),
            answer: Type.Optional(
                Type.String({
                    description: "The answer as JSON. Leave it out when the question no longer applies.",
                }),
            ),
        }),
        prepareArguments: (given) => withoutNulls(trimKeys(given)),
        execute: async (_, { id, answer }) => {
            const listed = questions.find(({ question }) => question.id === id);
            if (!listed)
                throw new Error(
                    `There is no question "${id}". There are: ${questions.map(({ question }) => question.id).join(", ") || "none"}.`,
                );
            if (changes.settled.some((own) => own.id === id)) throw new Error("It is settled already.");
            changes.settled.push({ id, answer: answer ? answerTo(listed.question, answer, locale) : null });
            return said(answer ? "Recorded. Propose the edits that put it in the text." : "Dropped.");
        },
    });
    return questions.length ? [ask, settle] : [ask];
}

function answerTo({ input }: Question, written: string, locale: Locale): Answer {
    let raw: unknown = written;
    try {
        raw = JSON.parse(written);
    } catch {
        // Models write a bare text as often as a quoted one.
    }
    try {
        const value = valueFor(input, raw);
        return { value, text: wordsFor(input, value, locale) };
    } catch (error) {
        throw new Error(`${(error as Error).message} The answer is ${valueForm(input)}.`);
    }
}
