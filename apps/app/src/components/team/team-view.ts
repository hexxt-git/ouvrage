import { MEMBER_ROLES, type MemberRole } from "@ouvrage/shared";

export const STATUSES = ["active", "invited", "expired"] as const;
export type Status = (typeof STATUSES)[number];

export const COLUMNS = ["member", "role", "status", "added"] as const;
export type Column = (typeof COLUMNS)[number];

const DIRECTIONS = ["asc", "desc"] as const;
type Direction = (typeof DIRECTIONS)[number];

/** What the team table shows, kept in the URL. A missing value means its default. */
export type TeamView = {
    role?: MemberRole;
    status?: Status;
    sort?: Column;
    dir?: Direction;
};

export const validateTeamView = (search: Record<string, unknown>): TeamView => ({
    role: MEMBER_ROLES.find((role) => role === search.role),
    status: STATUSES.find((status) => status === search.status),
    sort: COLUMNS.find((column) => column === search.sort),
    dir: DIRECTIONS.find((dir) => dir === search.dir),
});

/** Newest first, unless the view says otherwise. */
export const sortOf = ({ sort = "added", dir }: TeamView) => ({
    column: sort,
    direction: dir ?? firstDirection(sort),
});

const firstDirection = (column: Column): Direction => (column === "added" ? "desc" : "asc");

/** What pressing a column's name does: sort by it, or flip it when it already sorts. */
export function toggleSort(view: TeamView, column: Column): Pick<TeamView, "sort" | "dir"> {
    const current = sortOf(view);
    const flipped = current.direction === "asc" ? "desc" : "asc";
    const direction = current.column === column ? flipped : firstDirection(column);
    return {
        sort: column === "added" ? undefined : column,
        dir: direction === firstDirection(column) ? undefined : direction,
    };
}
