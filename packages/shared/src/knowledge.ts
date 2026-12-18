import { z } from "zod";
import type { DocumentKind } from "./documents.js";
import type { Person } from "./projects.js";

/** Whose knowledge an entry is: built into Ouvrage for everyone, or the company's own. */
export const KNOWLEDGE_ORIGINS = ["ouvrage", "company"] as const;
export type KnowledgeOrigin = (typeof KNOWLEDGE_ORIGINS)[number];

/** Folders of the built-in entries. */
export const KNOWLEDGE_AREAS = ["procurement", "building", "digital", "business", "craft"] as const;
export type KnowledgeArea = (typeof KNOWLEDGE_AREAS)[number];

export const KNOWLEDGE_CONFIDENCE = ["confirmed", "secondary", "check"] as const;

/** One entry of the knowledge base, whichever part it is in. */
export type KnowledgeRef = { origin: KnowledgeOrigin; id: string };

/** A built-in entry as a list shows it. Its id is `area/slug`, the same in both languages. */
export type KnowledgeEntrySummary = {
    id: string;
    area: KnowledgeArea;
    title: string;
    summary: string;
};

export type KnowledgeEntry = KnowledgeEntrySummary & {
    topics: string[];
    /** The documents it matters to; empty for all. */
    kinds: DocumentKind[];
    /** The day its sources were last read, as `2026-12-18`. */
    checked: string;
    /** Whether primary sources were read, only secondary ones, or something in it still has to be checked. */
    confidence: (typeof KNOWLEDGE_CONFIDENCE)[number];
    sources: { title: string; url: string }[];
    markdown: string;
};

export type ProjectTag = { id: string; name: string };

/** `unread` is a file that is only stored: a demo workspace never calls the model. */
export const SOURCE_STATUSES = ["reading", "ready", "failed", "unread"] as const;
export type SourceStatus = (typeof SOURCE_STATUSES)[number];

/**
 * Something a person gave the agent to read: a file, or a note written in the app. Every document of the workspace can
 * draw on it; the projects it is tagged with only say what it is about.
 */
export type SourceSummary = {
    id: string;
    title: string;
    /** The file it was read from; null for a note. */
    file: { name: string; mime: string; size: number } | null;
    /** One or two sentences on what is in it; empty until it is read. */
    summary: string;
    status: SourceStatus;
    projects: ProjectTag[];
    addedBy: Person | null;
    createdAt: Date;
    updatedAt: Date;
};

/** With the text the agent works from: what it read in the file, word for word where it could. */
export type SourceDetails = SourceSummary & { markdown: string };

export const SOURCE_PROJECTS_MAX = 20;
export const SOURCE_TITLE_MAX = 200;
export const NOTE_MAX = 200_000;
export const SOURCE_BYTES_MAX = 25_000_000;

/** What each of `READABLE_FILES` is served as, whatever the browser that sent it called it. */
const FILE_MIMES: Record<string, string> = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    md: "text/markdown",
    txt: "text/plain",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
};

/** The type of a file the agent can read, by its name; undefined for any other. */
export const readableMime = (name: string): string | undefined =>
    FILE_MIMES[/\.([a-z]+)$/i.exec(name)?.[1]?.toLowerCase() ?? ""];

/** A stored file handed over with something: its key comes from `files.createUpload`. */
export const uploadedSchema = z.object({
    key: z.string().min(1).max(500),
    name: z.string().trim().min(1).max(255),
});

/** A match in the knowledge base, with the passage that made it one. */
export type Found<T> = { item: T; section: string; excerpt: string };

export const noteSchema = z.object({
    title: z.string().trim().min(1).max(SOURCE_TITLE_MAX),
    markdown: z.string().trim().min(1).max(NOTE_MAX),
});
