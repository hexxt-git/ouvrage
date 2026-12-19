import { z } from "zod";
import type { OpenOffer } from "./actions.js";
import type { Locale } from "./config.js";
import type { DocumentKind } from "./documents.js";
import type { AssistantStep } from "./editor.js";
import type { Person } from "./projects.js";

/** How a question is answered. The agent picks the one that fits; the app has an input for each. */
export type QuestionInput =
    | { type: "text"; placeholder?: string }
    | { type: "longText"; placeholder?: string }
    | { type: "choice"; options: QuestionOption[]; multiple: boolean; other: boolean }
    /** Short items typed one after another, with some to pick from. */
    | { type: "chips"; suggestions: string[]; placeholder?: string }
    /** An amount or a range of them. `per` also shows it divided: by truck, by bed, by square metre. */
    | {
          type: "amount";
          unit: string;
          min: number;
          max: number;
          step: number;
          range: boolean;
          per?: { count: number; unit: string; label: string };
      }
    /** Named moments placed on a calendar, in order. `from` and `to` are months, like 2027-03. */
    | { type: "timeline"; milestones: string[]; from: string; to: string }
    /** What matters most, from first to last. */
    | { type: "ranking"; items: string[] }
    /** Where the answer sits between opposites. */
    | { type: "tradeoff"; axes: { id: string; from: string; to: string }[] }
    /** Lines of a thing and how many of it; `total` is how many there should be, when that is known. */
    | { type: "quantities"; suggestions: string[]; unit: string; total?: number }
    /** Who does what: people or parties against duties. */
    | { type: "matrix"; rows: string[]; columns: string[] }
    /** A whole split between items, always adding up to `total`: points, instalments, a budget. */
    | { type: "shares"; items: string[]; unit: string; total: number; step: number }
    /** What the agent would write by itself, to keep, correct or drop. */
    | { type: "proposals"; items: { id: string; text: string }[] }
    /** Existing material the agent reads instead of asking. */
    | { type: "files"; accept: string[] };

export type QuestionType = QuestionInput["type"];
export type InputOf<Type extends QuestionType> = Extract<QuestionInput, { type: Type }>;

export type QuestionOption = { value: string; label: string; hint?: string };

/** What each input answers with, as `Answer.value`. */
export type AnswerValues = {
    text: string;
    longText: string;
    choice: { picked: string[]; other: string };
    chips: string[];
    /** One number, or the two ends of a range. */
    amount: number[];
    /** A month per milestone, like 2027-03. */
    timeline: string[];
    ranking: string[];
    /** From -2 (all the way to `from`) to 2, by axis id. An axis left alone is absent. */
    tradeoff: Record<string, number>;
    quantities: { name: string; count: number }[];
    /** The columns marked in each row. */
    matrix: Record<string, string[]>;
    shares: { item: string; share: number }[];
    proposals: { id: string; verdict: "keep" | "change" | "drop"; text: string }[];
    /** `key` and `mime` say where each one is stored; the script of a demo only has names. */
    files: Attachment[];
};

export type Question = {
    id: string;
    prompt: string;
    /** One line on what to answer, or why it matters. */
    help?: string;
    /** The need it fills, once the needs are known. */
    needId?: string;
    input: QuestionInput;
    /** The agent's guess, filled in to be corrected, and what it comes from. */
    suggestion?: { value: unknown; reason: string };
};

/** An answer in plain words, however it was entered, beside the raw value of its input (`AnswerValues`). */
export type Answer = { text: string; value: unknown };

export type InterviewStep = {
    question: Question;
    status: "answered" | "skipped" | "assigned";
    answer: Answer | null;
    /** Who it was sent to, any of whom can answer; on an answered step, who answered it in the person's place. */
    assignees: Person[];
    /** The uploaded file the agent read the answer in, or several names with commas. */
    source: string | null;
    /** Who it was sent to and couldn't answer. */
    declined?: Person[];
};

/** What a person has put in a question's input without sending it, and the file it came from if one was read. */
export type TypedAnswer = { value: unknown; source: string | null };

/** Something the person said beside the questions, and what the agent did with it. */
export type Remark = {
    id: string;
    text: string;
    /** How many answers were given before it. */
    after: number;
    status: "reading" | "done" | "failed";
    /** Markdown; empty until it is read, or when that failed. */
    reply: string;
    /** The questions it answered or corrected. */
    changed: string[];
    /** What the agent looked up for its reply. */
    lookUps?: AssistantStep[];
    /** A document that exists, to change it rather than write another. */
    offer?: OpenOffer | null;
};

/** Something this kind of document can't do without. */
export type Need = {
    id: string;
    label: string;
    status: "missing" | "partial" | "covered";
};

/** `markdown` is empty while nothing is known for the section. */
export type DraftPreviewSection = { id: string; heading: string; markdown: string };

/**
 * An interview as the server knows it. It opens with the need in the person's own words. `kind` and `needs`
 * come after the first few questions, `draft` only once the agent has an idea of the whole (about eight).
 */
export type Interview = {
    id: string;
    /** The language it is held in, set by its first answer. */
    locale: Locale;
    /** `people` are those a question can be sent to. */
    project: { id: string; name: string; people: Person[] };
    title: string | null;
    kind: DocumentKind | null;
    needs: Need[];
    steps: InterviewStep[];
    /** In the order they were said. */
    remarks: Remark[];
    /** The one to answer now; null when the agent has all it needs, or while it is `thinking` or `stalled`. */
    question: Question | null;
    /** Why the question that is up was put again: what its answer didn't say. */
    note: string | null;
    /** What the agent looks up for the question it is finding, or looked up for the one that is up. */
    lookUps: AssistantStep[];
    /** A document that exists and may be the one to change, rather than writing another. */
    offer: OpenOffer | null;
    /** The agent is finding the next question. An `interview.changed` event says when it has. */
    thinking: boolean;
    /** The agent failed to find the next question. The answers are saved; it can be asked again. */
    stalled: boolean;
    /** Files being read for what they answer, by name. Until they are, there is no question to answer. */
    reading: string[];
    /** Files that couldn't be read, since the last answer. */
    unread: string[];
    /** Held by a demo's script: only the names of files are sent to it, nothing is uploaded. */
    scripted: boolean;
    draft: DraftPreviewSection[] | null;
    /** What the agent looked up to write it. */
    draftLookUps: AssistantStep[];
    /** The document it became: its questions are answered there from then on. */
    documentId: string | null;
    /** What is typed and not sent yet, by question. */
    typed: Record<string, TypedAnswer>;
    updatedAt: Date;
};

/** A question of a colleague's interview, as one of those it was sent to sees it. */
export type SentQuestion = {
    id: string;
    project: { id: string; name: string };
    /** The document it is for, once that is known. */
    title: string | null;
    kind: DocumentKind | null;
    /** Who asks, and since when. */
    from: Person;
    at: Date;
    question: Question;
    /** What the reader has typed and not sent. */
    typed: TypedAnswer | null;
    /** `replied` is the reader's own answer, `answered` someone else's (`by`); `withdrawn` needs none any more. */
    status: "open" | "replied" | "answered" | "declined" | "withdrawn";
    by: Person | null;
};

/** The interview people had when there was one per project. */
export const FIRST_INTERVIEW = "first";

/** A document being prepared: an interview left open, as the lists of documents show it. Only its person sees it. */
export type OpenInterview = Pick<Interview, "title" | "kind" | "updatedAt"> & {
    /** Which of the person's interviews in the project it is. */
    id: string;
    answers: number;
};
export type ListedInterview = OpenInterview & { project: Interview["project"] };

/** What can be read for answers. */
export const READABLE_FILES = [".pdf", ".docx", ".xlsx", ".md", ".txt", ".png", ".jpg", ".jpeg", ".webp"];

export const ANSWER_TEXT_MAX = 8000;
export const REMARK_MAX = 4000;

export const answerSchema = z.object({
    text: z.string().trim().min(1).max(ANSWER_TEXT_MAX),
    value: z.unknown(),
});

export const attachmentSchema = z.object({
    name: z.string().trim().min(1).max(255),
    size: z.number().int().min(0),
    /** Where the file was uploaded, and its type. */
    key: z.string().min(1).max(500).optional(),
    mime: z.string().max(200).optional(),
});
export type Attachment = z.infer<typeof attachmentSchema>;

/** What a file given before anything else is: the document itself, or something to write it from. */
export const FILE_ROLES = ["document", "material", "unsure"] as const;
export type FileRole = (typeof FILE_ROLES)[number];

/** A document made of a file as it stands; `incomplete` says what couldn't be taken from it. */
export type ImportedDocument = { id: string; title: string; incomplete: string | null };

/** What files say about one question, to be checked before it is sent as the answer; null when they say nothing. */
export type FoundAnswer = { answer: Answer | null };
