import { PROJECT_STATUSES, type ProjectStatus } from "@ouvrage/shared";

/** Which projects the page lists, kept in the URL. No status means all of them, except those archived. */
export type ProjectsView = { status?: ProjectStatus; archived?: true };

export const validateProjectsView = (search: Record<string, unknown>): ProjectsView => ({
    status: search.archived ? undefined : PROJECT_STATUSES.find((status) => status === search.status),
    archived: search.archived ? true : undefined,
});
