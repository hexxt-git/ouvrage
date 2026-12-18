import { z } from "zod";
import type { Person, Project } from "./projects.js";

/** `cdc` is a cahier des charges and `tdr` termes de référence, the two local organisations write most. */
export const DOCUMENT_KINDS = ["cdc", "tdr", "prd", "brd", "srs", "frd", "other"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** `planned` is a document the project will have and nobody has started. */
export const DOCUMENT_STATUSES = ["planned", "draft", "review", "approved"] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const DOCUMENT_TITLE_MAX = 200;

export const documentTitleSchema = z.string().trim().min(1).max(DOCUMENT_TITLE_MAX);

/** A document as its project lists it; without a title until it is started. */
export type ProjectDocument = {
    id: string;
    title: string | null;
    kind: DocumentKind;
    status: DocumentStatus;
};

export type RecentDocument = ProjectDocument & {
    project: Pick<Project, "id" | "name">;
    /** Who changed it last, and when. */
    editor: Person;
    updatedAt: Date;
};
