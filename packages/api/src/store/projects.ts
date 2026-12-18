import {
    PROJECT_PAGE_SIZE,
    projectStatus,
    type CreateProjectInput,
    type EditedDocument,
    type Person,
    type Project,
    type ProjectDetails,
    type ProjectStatus,
} from "@ouvrage/shared";
import type { Samples } from "../samples.js";
import type { Db } from "./db.js";
import { openIssues } from "./issues.js";

type Row = {
    id: string;
    name: string;
    client: string;
    brief: string;
    people: Person[];
    documents: (Omit<EditedDocument, "updatedAt"> & { updatedAt: string })[];
};

/** The people of project `p` still in the workspace, its creator first. */
export const PROJECT_PEOPLE = `COALESCE((
        SELECT json_agg(json_build_object('name', u."name", 'email', u."email")
                        ORDER BY (u."id" = p."createdById") DESC NULLS LAST, u."name")
        FROM "project_member" pm
        JOIN "member" m ON m."userId" = pm."userId" AND m."organizationId" = p."organizationId"
        JOIN "user" u ON u."id" = pm."userId"
        WHERE pm."projectId" = p."id"), '[]')`;

const SELECT = `SELECT p."id", p."name", p."client", p."brief", ${PROJECT_PEOPLE} AS "people", COALESCE((
        SELECT json_agg(json_build_object('id', d."id", 'title', d."title", 'kind', d."kind",
                                          'status', d."status", 'updatedAt', d."updatedAt")
                        ORDER BY d."updatedAt" DESC, d."id")
        FROM "document" d WHERE d."projectId" = p."id"), '[]') AS "documents"
    FROM "project" p`;

/** The same rule as `projectStatus`; the parameter `troubled` holds the ids of the projects with open issues. */
const statusWith = (troubled: string) => `(SELECT CASE WHEN p."id" = ANY(${troubled}::uuid[]) THEN 'attention'
        WHEN count(*) = 0 THEN 'notStarted'
        WHEN bool_and(d."status" = 'approved') THEN 'complete' ELSE 'inProgress' END
    FROM "document" d WHERE d."projectId" = p."id")`;

/** How many open issues each project has; those without any are left out. */
async function issueCounts(db: Db, organizationId: string, projectId?: string) {
    const counts = new Map<string, number>();
    for (const { project } of await openIssues(db, organizationId, projectId))
        counts.set(project.id, (counts.get(project.id) ?? 0) + 1);
    return counts;
}

function toProject({ id, name, client, people, ...row }: Row, issues = 0) {
    const documents = row.documents.map((item): EditedDocument => ({
        ...item,
        updatedAt: new Date(item.updatedAt),
    }));
    return { id, name, client, documents, status: projectStatus(documents, issues), issues, people };
}

const MATCHES = `($2::text IS NULL OR strpos(lower(p."name"), lower($2)) > 0
    OR strpos(lower(p."client"), lower($2)) > 0)`;

/** One page, newest first, starting below the project `cursor`. */
export async function projectPage(
    db: Db,
    organizationId: string,
    {
        status,
        running = false,
        search,
        cursor,
        limit = PROJECT_PAGE_SIZE,
    }: {
        status?: ProjectStatus;
        running?: boolean;
        search?: string;
        cursor?: string | null;
        limit?: number;
    } = {},
) {
    const issues = await issueCounts(db, organizationId);
    const rows: Row[] = await db.query(
        `${SELECT}
         WHERE p."organizationId" = $1 AND ${MATCHES}
           AND ($5::text IS NULL OR ${statusWith("$7")} = $5)
           AND (NOT $6::boolean OR ${statusWith("$7")} <> 'complete')
           AND ($3::uuid IS NULL OR (p."createdAt", p."id") < (
               SELECT c."createdAt", c."id" FROM "project" c WHERE c."id" = $3 AND c."organizationId" = $1))
         ORDER BY p."createdAt" DESC, p."id" DESC LIMIT $4`,
        [
            organizationId,
            search || null,
            cursor ?? null,
            limit + 1,
            status ?? null,
            running,
            [...issues.keys()],
        ],
    );
    const entries = rows.slice(0, limit).map((row) => toProject(row, issues.get(row.id)));
    return { entries, next: rows.length > limit ? entries.at(-1)!.id : null };
}

async function projectById(db: Db, organizationId: string, id: string): Promise<ProjectDetails | null> {
    const [row]: Row[] = await db.query(
        `${SELECT}
         WHERE p."organizationId" = $1 AND p."id" = $2`,
        [organizationId, id],
    );
    if (!row) return null;
    const issues = await issueCounts(db, organizationId, id);
    return { ...toProject(row, issues.get(id)), brief: row.brief, tasks: [] };
}

export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** A sample or a stored project, as `me` sees it. */
export async function findProject(
    db: Db,
    organizationId: string,
    id: string,
    me: Person,
    samples: Samples,
): Promise<ProjectDetails | null> {
    return samples.project(id, me) ?? (UUID.test(id) ? projectById(db, organizationId, id) : null);
}

/** How many projects the workspace has, and how many of each status match the search. */
export async function projectCounts(db: Db, organizationId: string, search?: string) {
    const rows: { status: ProjectStatus; total: number; found: number }[] = await db.query(
        `SELECT ${statusWith("$3")} AS "status", count(*)::int AS "total",
                count(*) FILTER (WHERE ${MATCHES})::int AS "found"
         FROM "project" p WHERE p."organizationId" = $1 GROUP BY 1`,
        [organizationId, search || null, [...(await issueCounts(db, organizationId)).keys()]],
    );
    return {
        total: rows.reduce((sum, row) => sum + row.total, 0),
        found: (status: ProjectStatus) => rows.find((row) => row.status === status)?.found ?? 0,
    };
}

/** The project, with its creator and the chosen people who are in the workspace. */
export async function insertProject(
    db: Db,
    organizationId: string,
    userId: string,
    { name, client, brief, memberIds }: CreateProjectInput,
) {
    const [created]: { id: string; name: string }[] = await db.query(
        `INSERT INTO "project" ("organizationId", "createdById", "name", "client", "brief")
         VALUES ($1, $2, $3, $4, $5) RETURNING "id", "name"`,
        [organizationId, userId, name, client, brief],
    );
    await db.query(
        `INSERT INTO "project_member" ("projectId", "userId")
         SELECT $1, "userId" FROM "member" WHERE "organizationId" = $2 AND "userId" = ANY($3)`,
        [created!.id, organizationId, [userId, ...memberIds]],
    );
    return created!;
}
