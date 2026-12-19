export const PROJECT_LISTS = ["documents", "issues", "files"] as const;
export type ProjectList = (typeof PROJECT_LISTS)[number];

/** Which of the project's lists is shown, kept in the URL. None means its documents. */
export type ProjectView = { list?: ProjectList };

export const validateProjectView = (search: Record<string, unknown>): ProjectView => ({
    list: PROJECT_LISTS.find((list) => list === search.list),
});
