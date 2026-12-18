import {
    DOCUMENT_STATUSES,
    ISSUE_CATEGORIES,
    PROJECT_STATUSES,
    type DocumentStatus,
    type IssueCategory,
    type ProjectStatus,
} from "@ouvrage/shared";

export const OVERVIEW_LISTS = ["issues", "projects", "documents"] as const;
export type OverviewList = (typeof OVERVIEW_LISTS)[number];

/**
 * What the overview lists, kept in the URL: the issues unless `list` says otherwise, and which ones
 * (`issues`, `status` and `documents` filter a list each). No filter means all of them.
 */
export type OverviewView = {
    list?: OverviewList;
    issues?: IssueCategory;
    status?: ProjectStatus;
    documents?: DocumentStatus;
};

export const validateOverviewView = (search: Record<string, unknown>): OverviewView => ({
    list: OVERVIEW_LISTS.find((list) => list === search.list),
    issues: ISSUE_CATEGORIES.find((category) => category === search.issues),
    status: PROJECT_STATUSES.find((status) => status === search.status),
    documents: DOCUMENT_STATUSES.find((status) => status === search.documents),
});
