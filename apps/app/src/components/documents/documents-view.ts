import {
    DOCUMENT_COLUMNS,
    DOCUMENT_KINDS,
    DOCUMENT_STATUSES,
    SORT_DIRECTIONS,
    type DocumentColumn,
    type DocumentKind,
    type DocumentStatus,
    type SortDirection,
} from "@ouvrage/shared";

/** `preparing` are those whose questions the reader is still answering: they aren't written yet. */
export const LISTED_STATUSES = ["preparing", ...DOCUMENT_STATUSES] as const;
export type ListedStatus = DocumentStatus | "preparing";

/** What the documents page lists, kept in the URL. A missing value means its default. */
export type DocumentsView = {
    status?: ListedStatus;
    kind?: DocumentKind;
    sort?: DocumentColumn;
    dir?: SortDirection;
};

export const validateDocumentsView = (search: Record<string, unknown>): DocumentsView => ({
    status: LISTED_STATUSES.find((status) => status === search.status),
    kind: DOCUMENT_KINDS.find((kind) => kind === search.kind),
    sort: DOCUMENT_COLUMNS.find((column) => column === search.sort),
    dir: SORT_DIRECTIONS.find((dir) => dir === search.dir),
});

const firstDirection = (column: DocumentColumn): SortDirection => (column === "edited" ? "desc" : "asc");

/** The last edited first, unless the view says otherwise. */
export const sortOf = ({ sort = "edited", dir }: DocumentsView) => ({
    column: sort,
    direction: dir ?? firstDirection(sort),
});

/** What pressing a column's name does: sort by it, or flip it when it already sorts. */
export function toggleSort(view: DocumentsView, column: DocumentColumn): Pick<DocumentsView, "sort" | "dir"> {
    const current = sortOf(view);
    const flipped = current.direction === "asc" ? "desc" : "asc";
    const direction = current.column === column ? flipped : firstDirection(column);
    return {
        sort: column === "edited" ? undefined : column,
        dir: direction === firstDirection(column) ? undefined : direction,
    };
}
