import {
    PROJECT_PAGE_SIZE,
    projectStatus,
    type CreateProjectInput,
    type DocumentKind,
    type Person,
    type Project,
    type ProjectDetails,
    type ProjectDocument,
} from "@ouvrage/shared";
import type { Db } from "./db.js";

type Row = {
    id: string;
    name: string;
    client: string;
    brief: string;
    kinds: DocumentKind[];
    people: Person[];
};

/** A project and those of its people still in the workspace, its creator first. */
const SELECT = `SELECT p."id", p."name", p."client", p."brief", p."kinds", COALESCE((
        SELECT json_agg(json_build_object('name', u."name", 'email', u."email")
                        ORDER BY (u."id" = p."createdById") DESC NULLS LAST, u."name")
        FROM "project_member" pm
        JOIN "member" m ON m."userId" = pm."userId" AND m."organizationId" = p."organizationId"
        JOIN "user" u ON u."id" = pm."userId"
        WHERE pm."projectId" = p."id"), '[]') AS "people"
    FROM "project" p`;

/** Documents aren't stored yet: a project has the ones it was set up with, none of them started. */
function toProject({ id, name, client, kinds, people }: Row): Project {
    const documents = kinds.map((kind): ProjectDocument => ({
        id: `${id}-${kind}`,
        title: null,
        kind,
        status: "planned",
    }));
    return { id, name, client, documents, status: projectStatus(documents, 0), issues: 0, people };
}

const MATCHES = `($2::text IS NULL OR strpos(lower(p."name"), lower($2)) > 0
    OR strpos(lower(p."client"), lower($2)) > 0)`;

/** One page, newest first, starting below the project `cursor`. */
export async function projectPage(
    db: Db,
    organizationId: string,
    {
        search,
        cursor,
        limit = PROJECT_PAGE_SIZE,
    }: { search?: string; cursor?: string | null; limit?: number } = {},
) {
    const rows: Row[] = await db.query(
        `${SELECT}
         WHERE p."organizationId" = $1 AND ${MATCHES}
           AND ($3::uuid IS NULL OR (p."createdAt", p."id") < (
               SELECT c."createdAt", c."id" FROM "project" c WHERE c."id" = $3 AND c."organizationId" = $1))
         ORDER BY p."createdAt" DESC, p."id" DESC LIMIT $4`,
        [organizationId, search || null, cursor ?? null, limit + 1],
    );
    const entries = rows.slice(0, limit).map(toProject);
    return { entries, next: rows.length > limit ? entries.at(-1)!.id : null };
}

export async function projectById(
    db: Db,
    organizationId: string,
    id: string,
): Promise<ProjectDetails | null> {
    const [row]: Row[] = await db.query(
        `${SELECT}
         WHERE p."organizationId" = $1 AND p."id" = $2`,
        [organizationId, id],
    );
    return row ? { ...toProject(row), brief: row.brief } : null;
}

/** How many projects the workspace has, how many match the search, and how many documents they have in all. */
export async function projectCounts(db: Db, organizationId: string, search?: string) {
    const [counts]: [{ total: number; found: number; documents: number }] = await db.query(
        `SELECT count(*)::int AS "total", count(*) FILTER (WHERE ${MATCHES})::int AS "found",
                COALESCE(sum(cardinality(p."kinds")), 0)::int AS "documents"
         FROM "project" p WHERE p."organizationId" = $1`,
        [organizationId, search || null],
    );
    return counts;
}

/** The project, with its creator and the chosen people who are in the workspace. */
export async function insertProject(
    db: Db,
    organizationId: string,
    userId: string,
    { name, client, brief, kinds, memberIds }: CreateProjectInput,
) {
    const [created]: { id: string; name: string }[] = await db.query(
        `INSERT INTO "project" ("organizationId", "createdById", "name", "client", "brief", "kinds")
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING "id", "name"`,
        [organizationId, userId, name, client, brief, kinds],
    );
    await db.query(
        `INSERT INTO "project_member" ("projectId", "userId")
         SELECT $1, "userId" FROM "member" WHERE "organizationId" = $2 AND "userId" = ANY($3)`,
        [created!.id, organizationId, [userId, ...memberIds]],
    );
    return created!;
}
