import { PROJECT_STATUSES, type ProjectStatus } from "@ouvrage/shared";

/** Which projects the page lists, kept in the URL. No status means all of them. */
export type ProjectsView = { status?: ProjectStatus };

export const validateProjectsView = (search: Record<string, unknown>): ProjectsView => ({
    status: PROJECT_STATUSES.find((status) => status === search.status),
});
