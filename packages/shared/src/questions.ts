import type { Answer, Question, TypedAnswer } from "./interview.js";
import type { Person } from "./projects.js";

/** A question about a document that is already written, left by its interview or asked since. */
export type DocumentQuestion = {
    question: Question;
    /** `answered` waits to be worked into the text; `waiting` was sent to the people in `to`. */
    status: "open" | "waiting" | "answered";
    to: Person[];
    /** Who it was sent to and couldn't answer. */
    declined: Person[];
    answer: Answer | null;
    /** What is typed and not sent. */
    typed: TypedAnswer | null;
};
