import { z } from "zod";
import type { AssistantAction, Comparison } from "./actions.js";
import type { AuditRuleId } from "./audit.js";
import { LOCALES } from "./config.js";
import type { DocumentSettings } from "./details.js";
import { attachmentSchema } from "./interview.js";
import { DOCUMENT_STATUSES, documentTitleSchema, type ProjectDocument } from "./documents.js";
import { IMAGE_MAX_BYTES, IMAGE_TYPES, type ImageExtension } from "./markdown.js";
import { ISSUE_CATEGORIES } from "./overview.js";
import type { Person, Project } from "./projects.js";

/** What the agent looks for. `contradiction` sets a passage against another one, often in another document. */
export const FOUND_CATEGORIES = [...ISSUE_CATEGORIES, "contradiction"] as const;
/** `compliance` only comes from the rules of the audit. */
export const REVIEW_CATEGORIES = [...FOUND_CATEGORIES, "compliance"] as const;
export type ReviewCategory = (typeof REVIEW_CATEGORIES)[number];

/** Something the AI review found in the text. It is open while its passage is in the text and nobody dismissed it. */
export type ReviewIssue = {
    id: string;
    category: ReviewCategory;
    /** The passage it is about, word for word; null when something is absent from `section`. */
    quote: string | null;
    /** The text of the heading it comes under. */
    section: string;
    summary: string;
    explanation: string;
    /** The other side of a contradiction. */
    against: {
        document: Pick<ProjectDocument, "id" | "title" | "kind">;
        section: string;
        quote: string;
    } | null;
    dismissed: boolean;
    /** The rule of the audit it comes from; absent when the agent found it. */
    rule?: AuditRuleId | null;
};

export const EDIT_STATES = ["pending", "accepted", "rejected"] as const;
export type EditState = (typeof EDIT_STATES)[number];

/** A change the AI proposes: it waits as a diff until someone accepts or rejects it. People's edits apply directly. */
export type ProposedEdit = {
    id: string;
    /** The text of the heading it comes under: the same words may stand in two sections. */
    section: string;
    /** Word for word, within one paragraph, list item or cell; empty to add `after` at the end of the section. */
    before: string;
    /** Plain text in place of `before`; Markdown when it is added. */
    after: string;
    /**
     * Whole paragraphs, lists or tables: `before` is their text, a line each, and `after` the Markdown that takes
     * their place, empty when they only go.
     */
    blocks?: true;
    /** The address of an image of the text that `after`, another image, takes the place of. */
    image?: string;
    /** The issue it settles, if any. */
    issueId: string | null;
    /** The same, when it settles several or comes from the chat. */
    settles?: string[];
    state: EditState;
};

/** The issues an edit settles once it is accepted. */
export const issuesOf = ({ issueId, settles = [] }: Pick<ProposedEdit, "issueId" | "settles">): string[] => [
    ...new Set(issueId ? [issueId, ...settles] : settles),
];

/**
 * The issues that are settled now that these edits were accepted: nothing proposed for them still waits, or was
 * rejected.
 */
export function settledBy(messages: Pick<AssistantMessage, "edits">[], accepted: string[]): string[] {
    const edits = messages.flatMap((message) => message.edits);
    const touched = new Set(edits.filter(({ id }) => accepted.includes(id)).flatMap(issuesOf));
    const last = messages.filter((message) => message.edits.some(({ id }) => accepted.includes(id))).at(-1);
    return [...touched].filter((issue) =>
        last!.edits.every((edit) => edit.state === "accepted" || !issuesOf(edit).includes(issue)),
    );
}

/** The chat once these edits became `state`, and the issues that are left. */
export function withSettled(
    messages: AssistantMessage[],
    issues: ReviewIssue[],
    edits: string[],
    state: EditState,
) {
    const after = messages.map((message) => ({
        ...message,
        edits: message.edits.map((edit) => (edits.includes(edit.id) ? { ...edit, state } : edit)),
    }));
    const settled = state === "accepted" ? settledBy(after, edits) : [];
    return { messages: after, issues: issues.filter(({ id }) => !settled.includes(id)) };
}

/** Something the agent looked up: in the library, the list of documents, a whole text or page, or on the web. */
export type AssistantStep = {
    id: string;
    type: "search" | "list" | "read" | "web";
    /** What it looked for, or the title of what it read. */
    query: string;
    /** What came of it; null while it is under way. `href` is an address as tags have them, or one of the web. */
    found: { title: string; href: string }[] | null;
};

export type AssistantMessage = {
    id: string;
    from: "person" | "assistant";
    text: string;
    /** Who asked; absent from older ones and from answers. */
    by?: Person;
    /** The passage a person asked about. */
    quote: string | null;
    edits: ProposedEdit[];
    /** In order; absent when it looked nothing up. */
    steps?: AssistantStep[];
    /** The buttons under it. */
    actions?: AssistantAction[];
    comparison?: Comparison;
    /** The questions it added to the document's list, as they are worded. */
    asked?: string[];
    /** Nobody asked: it found issues as it read along, and says so. */
    note?: boolean;
    /** What the person gave with it; `href` is the source it became, null when it couldn't be read. */
    files?: { name: string; href: string | null }[];
};

/**
 * What `documents.ask` streams: each edit as soon as it is proposed and the answer as it is written, then the whole
 * message, whose edits have the same ids.
 */
export type AssistantEvent =
    | { type: "text"; text: string }
    | { type: "edit"; edit: ProposedEdit }
    /** A look-up that starts, then the same once something came of it. */
    | { type: "step"; step: AssistantStep }
    /** An image is being drawn, which takes a while. */
    | { type: "drawing" }
    | { type: "done"; message: AssistantMessage };

/**
 * Kept once a document has rested for a few hours after an edit, and at least once a day while it is being
 * edited. `people` are those who wrote in it since the version before.
 */
export type DocumentVersion = {
    id: string;
    savedAt: Date;
    people: Person[];
    markdown: string;
};

export type DocumentDetails = ProjectDocument & {
    project: Pick<Project, "id" | "name" | "client">;
    /** Without a client of its own, it is for the project's. */
    details: DocumentSettings;
    /** Its project is archived: it can only be read. */
    archived?: boolean;
    /** It has the report of an audit. */
    audited?: boolean;
    /** The reader may delete it: they created its project, or are an admin. */
    canRemove?: boolean;
    people: Person[];
    /** Who else has it open right now. */
    here: Person[];
    markdown: string;
    /** Goes up with every change of the text; a save says which one it was written from. */
    revision: number;
    updatedAt: Date;
    issues: ReviewIssue[];
    messages: AssistantMessage[];
    /** The newest first. */
    versions: DocumentVersion[];
};

/**
 * The document after a save. When `saved` is false it had changed since the revision the text was written from:
 * nothing was saved, and the text as it stands is here to be merged.
 */
export type SavedDocument = Pick<DocumentDetails, "markdown" | "revision" | "updatedAt"> & { saved: boolean };

/** How long a document rests before its text is kept as a version, and the longest a version waits. */
export const VERSION_REST_MS = 3 * 3_600_000;
export const VERSION_AT_MOST_MS = 24 * 3_600_000;

export const DOCUMENT_MARKDOWN_MAX = 500_000;
export const ASSISTANT_REQUEST_MAX = 2000;

const id = z.string().min(1).max(100);
export const saveDocumentSchema = z.object({
    id,
    markdown: z.string().max(DOCUMENT_MARKDOWN_MAX),
    /** The one the text was written from. */
    revision: z.number().int().min(0),
});
export const dismissIssueSchema = z.object({ id, issueId: id, dismissed: z.boolean() });
export const settleEditsSchema = z.object({
    id,
    edits: z.array(id).min(1).max(200),
    state: z.enum(EDIT_STATES),
});
export const settleActionSchema = z.object({ id, actionId: id });
export const documentStatusSchema = z.object({ id, status: z.enum(DOCUMENT_STATUSES) });
export const renameDocumentSchema = z.object({ id, title: documentTitleSchema });
export const restoreVersionSchema = z.object({ id, versionId: id });
export const addImageSchema = z.object({
    extension: z.enum(Object.keys(IMAGE_TYPES) as [ImageExtension, ...ImageExtension[]]),
    size: z.number().int().positive().max(IMAGE_MAX_BYTES),
});
export const EXPORT_FORMATS = ["docx", "pdf", "md"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];
export const exportDocumentSchema = z.object({
    id,
    format: z.enum(EXPORT_FORMATS),
    /** An older version; without one, the text as it stands. */
    versionId: id.optional(),
    /** For the words around the text: the cover, the contents, the signatures. */
    locale: z.enum(LOCALES),
});
/** Files given with one request. */
export const ASK_FILES_MAX = 5;

export const askAssistantSchema = z.object({
    id,
    text: z.string().trim().min(1).max(ASSISTANT_REQUEST_MAX),
    /** The passage it is about, and the heading it comes under. */
    quote: z.string().max(5000).nullable(),
    section: z.string().max(500).nullable(),
    /** Uploaded by the one who asks; they become sources of the project. */
    files: z
        .array(attachmentSchema.required({ key: true }))
        .max(ASK_FILES_MAX)
        .optional(),
    /** The question of the document's list whose answer this puts in the text. */
    answered: id.optional(),
    /** The issue this asks to fix. */
    issue: id.optional(),
    /** The reader's: entries are looked up in it. The answer is in the language of the request. */
    locale: z.enum(LOCALES),
});
export type AskAssistantInput = z.infer<typeof askAssistantSchema>;
