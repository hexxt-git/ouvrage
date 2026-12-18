import { z } from "zod";
import type { Person, Project } from "./projects.js";

/** `cdc` is a cahier des charges and `tdr` termes de référence, the two local organisations write most. */
export const DOCUMENT_KINDS = ["cdc", "tdr", "prd", "brd", "srs", "frd", "other"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const DOCUMENT_STATUSES = ["draft", "review", "approved"] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const DOCUMENT_TITLE_MAX = 200;
export const RECENT_DOCUMENTS = 10;

export const documentTitleSchema = z.string().trim().min(1).max(DOCUMENT_TITLE_MAX);

/** A document as its project lists it. */
export type ProjectDocument = {
    id: string;
    title: string;
    kind: DocumentKind;
    status: DocumentStatus;
};

export const DOCUMENTS_PAGE_SIZE = 40;
export const DOCUMENT_COLUMNS = ["title", "project", "status", "issues", "edited"] as const;
export type DocumentColumn = (typeof DOCUMENT_COLUMNS)[number];
export const SORT_DIRECTIONS = ["asc", "desc"] as const;
export type SortDirection = (typeof SORT_DIRECTIONS)[number];

export const listDocumentsSchema = z.object({
    /** In its title, or in its project's name. */
    search: z.string().trim().max(200).optional(),
    status: z.enum(DOCUMENT_STATUSES).optional(),
    kind: z.enum(DOCUMENT_KINDS).optional(),
    sort: z.enum(DOCUMENT_COLUMNS).default("edited"),
    /** Not "direction": tRPC sends its own under that name with the pages of a list. */
    order: z.enum(SORT_DIRECTIONS).default("desc"),
    /** How many were already given. */
    cursor: z.number().int().min(0).nullish(),
});
export type ListDocumentsInput = z.infer<typeof listDocumentsSchema>;

/** A document as the list of all of them shows it. */
export type ListedDocument = RecentDocument & {
    /** Open AI findings. */
    issues: number;
    /** The reader may delete it. */
    canRemove: boolean;
};

export type RecentDocument = ProjectDocument & {
    project: Pick<Project, "id" | "name">;
    /** Who changed it last, and when. */
    editor: Person;
    updatedAt: Date;
};
