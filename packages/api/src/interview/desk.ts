import { TRPCError } from "@trpc/server";
import type {
    Answer,
    Attachment,
    FoundAnswer,
    Interview,
    KnowledgeRef,
    Locale,
    Person,
    ProjectDetails,
    TypedAnswer,
} from "@ouvrage/shared";
import { heldByAgent } from "./agent.js";
import { heldByScript } from "./script.js";
import type { Desk } from "./stored.js";

/**
 * One of a person's interviews in a project, whoever asks the questions. Everything answered or typed is stored before
 * a call returns; the agent thinks after it has, and the live stream says when there is something new.
 */
export type HeldInterview = {
    read(locale: Locale): Promise<Interview>;
    /**
     * Stores what is being typed. Over an answer given before, `answer` takes the old one's place at once; it is
     * null while what is typed is no answer yet.
     */
    keep(questionId: string, typed: TypedAnswer, answer: Answer | null, locale: Locale): Promise<Interview>;
    /** The person is done correcting answers: what follows from them is found again. */
    rethink(): Promise<Interview>;
    answer(questionId: string, answer: Answer, source: string | null, locale: Locale): Promise<Interview>;
    skip(questionId: string): Promise<Interview>;
    assign(questionId: string, people: Person[]): Promise<Interview>;
    /** Anything the person says beside the questions. The agent reads it after this returns. */
    say(text: string, locale: Locale): Promise<Interview>;
    /** What files, or one entry of the knowledge base, answer to one question, which is left to the person to send. */
    look(questionId: string, where: Attachment[] | KnowledgeRef): Promise<FoundAnswer>;
    /** Answers what it can from files. */
    attach(files: Attachment[], locale: Locale): Promise<Interview>;
    resume(): Promise<Interview>;
    restart(): Promise<Interview>;
    /** Gives the document up, with every answer. */
    discard(): Promise<void>;
    /** The person goes away: with a draft it becomes a document, behind this call; without one it waits for them. */
    leave(): Promise<void>;
    /**
     * The document it becomes, or null while the draft is still being written: ask again. The questions left go with
     * the document.
     */
    finish(): Promise<{ id: string; title: string } | null>;
};

/** `people` of `project` are those a question can be sent to. */
export const interviewFor = (
    desk: Desk & { member: { demo: boolean } },
    project: ProjectDetails,
    interviewId: string,
): HeldInterview => (desk.member.demo ? heldByScript : heldByAgent)(desk, project, interviewId);

export const unknownQuestion = () =>
    new TRPCError({ code: "NOT_FOUND", message: "There is no such question." });
