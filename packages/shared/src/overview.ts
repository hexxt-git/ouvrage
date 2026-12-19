import type { ProjectDocument } from "./documents.js";
import type { ReviewCategory } from "./editor.js";
import type { Person, Project, ProjectQuestion } from "./projects.js";

export const ISSUE_CATEGORIES = ["ambiguity", "missing", "repetition"] as const;
export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

/** Something the AI review found in a document and nobody has settled yet. */
export type Issue = {
    id: string;
    category: ReviewCategory;
    summary: string;
    document: Pick<ProjectDocument, "id" | "title" | "kind">;
    section: string;
    project: Pick<Project, "id" | "name">;
    owner: Person;
};

export type OverviewData = {
    /**
     * The average score of the documents the review has read, out of 100, and its change in points when it is
     * known. Null when it has read none.
     */
    health: { score: number; change: number | null } | null;
    /** Every issue the AI review ever found, settled ones included. */
    caught: number;
    approved: number;
    /** All the documents of all the projects. */
    documents: number;
    /** Requirements written, in all documents. */
    requirements: number;
    /** Documents waiting for someone's approval. */
    awaiting: number;
    /** Those still open, the most pressing first. */
    issues: Issue[];
    /** What colleagues asked the reader and still wait for; absent from samples. */
    questions?: AskedYou[];
};

export type AskedYou = Pick<ProjectQuestion, "id" | "prompt" | "title" | "from"> & {
    project: Pick<Project, "id" | "name">;
};
