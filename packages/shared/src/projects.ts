import { z } from "zod";
import type { ProjectDocument, RecentDocument } from "./documents.js";
import type { OpenInterview } from "./interview.js";
import type { Issue } from "./overview.js";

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
    /** Who works on it besides its creator, as user ids. */
    memberIds: z.array(z.string().max(100)).max(200).default([]),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

const projectId = z.string().min(1).max(100);
export const updateProjectSchema = createProjectSchema.pick({ name: true, client: true }).extend({
    id: projectId,
    brief: z.string().trim().max(PROJECT_BRIEF_MAX),
});
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

/** Who joins a project and who leaves it, by email: what others changed meanwhile stays. */
export const projectPeopleSchema = z.object({
    id: projectId,
    add: z.array(z.string().max(320)).max(200),
    remove: z.array(z.string().max(320)).max(200),
});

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

/** An interview question sent to colleagues that still waits for its answer. */
export type ProjectQuestion = {
    id: string;
    interviewId: string;
    questionId: string;
    prompt: string;
    /** The document it is for; empty until it has a name. */
    title: string;
    /** Null while that document isn't written. */
    documentId: string | null;
    from: Person;
    /** Who can answer it. */
    to: Person[];
    /** The reader is one of them. Otherwise the reader sent it. */
    mine: boolean;
};

export type EditedDocument = ProjectDocument & Pick<RecentDocument, "updatedAt">;

export type ProjectDetails = Omit<Project, "documents"> &
    Pick<CreateProjectInput, "brief"> & {
        /** The last edited first. */
        documents: EditedDocument[];
        /** What the AI review found in its documents and nobody has settled, the most pressing first. */
        openIssues: Issue[];
        /** Those the reader has to answer or is waiting for. */
        questions: ProjectQuestion[];
        /** When it was put away: it is then out of the lists, and nothing in it can be changed until it is restored. */
        archivedAt: Date | null;
        /** The reader may delete it and its documents: they created it, or are an admin. */
        canRemove?: boolean;
        /** The new documents the reader has started and not finished, the last touched first. */
        interviews?: OpenInterview[];
    };

/** Follows from the project's documents; nobody sets it. */
export function projectStatus(documents: ProjectDocument[], issues: number): ProjectStatus {
    if (issues) return "attention";
    if (!documents.length) return "notStarted";
    return documents.every(({ status }) => status === "approved") ? "complete" : "inProgress";
}
