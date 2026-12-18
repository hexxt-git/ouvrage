import { z } from "zod";
import { DOCUMENT_KINDS, type ProjectDocument } from "./documents.js";

export const PROJECT_STATUSES = ["notStarted", "inProgress", "attention", "complete"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_NAME_MAX = 120;
export const PROJECT_BRIEF_MAX = 4000;
export const PROJECT_PAGE_SIZE = 24;
export const RECENT_PROJECTS = 3;

export const createProjectSchema = z.object({
    name: z.string().trim().min(1).max(PROJECT_NAME_MAX),
    /** The client or department it is for; empty when there is none. */
    client: z.string().trim().max(PROJECT_NAME_MAX),
    /** What it is about, in the team's words: background for its documents. */
    brief: z.string().trim().max(PROJECT_BRIEF_MAX).default(""),
    /** The documents it should end up with. */
    kinds: z.array(z.enum(DOCUMENT_KINDS)).max(DOCUMENT_KINDS.length).default([]),
    /** Who works on it besides its creator, as user ids. */
    memberIds: z.array(z.string().max(100)).max(200).default([]),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export type Person = { name: string; email: string };

export type Project = {
    id: string;
    name: string;
    client: string;
    /** What it is made of: PRDs, cahiers des charges… Its progress is how many of them are approved. */
    documents: ProjectDocument[];
    status: ProjectStatus;
    /** Open AI findings, in all its documents. */
    issues: number;
    people: Person[];
};

export type ProjectDetails = Project & Pick<CreateProjectInput, "brief">;

/** Follows from the project's documents; nobody sets it. */
export function projectStatus(documents: ProjectDocument[], issues: number): ProjectStatus {
    if (issues) return "attention";
    if (documents.every(({ status }) => status === "planned")) return "notStarted";
    return documents.every(({ status }) => status === "approved") ? "complete" : "inProgress";
}
