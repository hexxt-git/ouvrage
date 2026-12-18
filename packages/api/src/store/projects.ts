import {
    PROJECT_PAGE_SIZE,
    projectStatus,
    type CreateProjectInput,
    type EditedDocument,
    type Person,
    type Project,
    type ProjectDetails,
    type ProjectStatus,
    type UpdateProjectInput,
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
    archivedAt: Date | null;
};

/** The people of project `p` still in the workspace, its creator first. */
export const PROJECT_PEOPLE = `COALESCE((
        SELECT json_agg(json_build_object('name', u."name", 'email', u."email")
                        ORDER BY (u."id" = p."createdById") DESC NULLS LAST, u."name")
        FROM "project_member" pm
        JOIN "member" m ON m."userId" = pm."userId" AND m."organizationId" = p."organizationId"
        JOIN "user" u ON u."id" = pm."userId"
        WHERE pm."projectId" = p."id"), '[]')`;

const SELECT = `SELECT p."id", p."name", p."client", p."brief", p."archivedAt", ${PROJECT_PEOPLE} AS "people", COALESCE((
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
async function issueCounts(
    db: Db,
    organizationId: string,
    which: { projectId?: string; archived?: boolean } = {},
) {
    const counts = new Map<string, number>();
    for (const { project } of await openIssues(db, organizationId, which))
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

/** One page of the projects at hand, or with `archived` of those put away, newest first, below the project `cursor`. */
export async function projectPage(
    db: Db,
    organizationId: string,
    {
        status,
        running = false,
        archived = false,
        search,
        cursor,
        limit = PROJECT_PAGE_SIZE,
    }: {
        status?: ProjectStatus;
        running?: boolean;
        archived?: boolean;
        search?: string;
        cursor?: string | null;
        limit?: number;
    } = {},
) {
    const issues = await issueCounts(db, organizationId, { archived });
    const rows: Row[] = await db.query(
        `${SELECT}
         WHERE p."organizationId" = $1 AND (p."archivedAt" IS NOT NULL) = $8 AND ${MATCHES}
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
            archived,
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
    const issues = await issueCounts(db, organizationId, { projectId: id });
    return { ...toProject(row, issues.get(id)), brief: row.brief, tasks: [], archivedAt: row.archivedAt };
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

/**
 * How many projects the workspace has at hand, how many of each status match the search, and how many that are
 * archived do.
 */
export async function projectCounts(db: Db, organizationId: string, search?: string) {
    const rows: { status: ProjectStatus; total: number; found: number }[] = await db.query(
        `SELECT ${statusWith("$3")} AS "status", count(*)::int AS "total",
                count(*) FILTER (WHERE ${MATCHES})::int AS "found"
         FROM "project" p WHERE p."organizationId" = $1 AND p."archivedAt" IS NULL GROUP BY 1`,
        [organizationId, search || null, [...(await issueCounts(db, organizationId)).keys()]],
    );
    const [away]: { archived: number }[] = await db.query(
        `SELECT count(*)::int AS "archived" FROM "project" p
         WHERE p."organizationId" = $1 AND p."archivedAt" IS NOT NULL AND ${MATCHES}`,
        [organizationId, search || null],
    );
    return {
        archived: away!.archived,
        total: rows.reduce((sum, row) => sum + row.total, 0),
        found: (status: ProjectStatus) => rows.find((row) => row.status === status)?.found ?? 0,
    };
}

type Locked = {
    name: string;
    client: string;
    brief: string;
    createdById: string | null;
    archived: boolean;
    documentIds: string[];
};

/** Locks a project of the workspace until the transaction ends. */
async function lock(tx: Db, organizationId: string, id: string): Promise<Locked | null> {
    if (!UUID.test(id)) return null;
    const [row]: Locked[] = await tx.query(
        `SELECT p."name", p."client", p."brief", p."createdById", p."archivedAt" IS NOT NULL AS "archived",
                ARRAY(SELECT d."id" FROM "document" d WHERE d."projectId" = p."id") AS "documentIds"
         FROM "project" p WHERE p."id" = $1 AND p."organizationId" = $2 FOR UPDATE`,
        [id, organizationId],
    );
    return row ?? null;
}

/** What a change of a project concerns; `changed` is false when it already was like that. */
type Changed = Pick<Locked, "name" | "documentIds"> & { changed: boolean };
type Refused = "notFound" | "locked";

export async function updateProject(
    tx: Db,
    organizationId: string,
    { id, name, client, brief }: UpdateProjectInput,
): Promise<Refused | Changed> {
    const row = await lock(tx, organizationId, id);
    if (!row) return "notFound";
    if (row.archived) return "locked";
    const { documentIds } = row;
    if (row.name === name && row.client === client && row.brief === brief)
        return { name, documentIds, changed: false };
    await tx.query(`UPDATE "project" SET "name" = $2, "client" = $3, "brief" = $4 WHERE "id" = $1`, [
        id,
        name,
        client,
        brief,
    ]);
    return { name, documentIds, changed: true };
}

/** Only people of the workspace can be added. */
export async function changeProjectPeople(
    tx: Db,
    organizationId: string,
    { id, add, remove }: { id: string; add: string[]; remove: string[] },
): Promise<Refused | Changed> {
    const row = await lock(tx, organizationId, id);
    if (!row) return "notFound";
    if (row.archived) return "locked";
    const [[, left], joined]: [[unknown, number], unknown[]] = [
        await tx.query(
            `DELETE FROM "project_member" pm USING "user" u
             WHERE pm."projectId" = $1 AND u."id" = pm."userId" AND u."email" = ANY($2)`,
            [id, remove],
        ),
        await tx.query(
            `INSERT INTO "project_member" ("projectId", "userId")
             SELECT $1, m."userId" FROM "member" m JOIN "user" u ON u."id" = m."userId"
             WHERE m."organizationId" = $2 AND u."email" = ANY($3)
             ON CONFLICT DO NOTHING RETURNING "userId"`,
            [id, organizationId, add],
        ),
    ];
    const { name, documentIds } = row;
    return { name, documentIds, changed: left > 0 || joined.length > 0 };
}

/** The people of the workspace with these addresses. */
export const peopleOf = (db: Db, organizationId: string, emails: string[]): Promise<Person[]> =>
    db.query(
        `SELECT u."name", u."email" FROM "member" m JOIN "user" u ON u."id" = m."userId"
         WHERE m."organizationId" = $1 AND u."email" = ANY($2) ORDER BY u."name"`,
        [organizationId, emails],
    );

/** Whether someone created the project, which lets them delete it and its documents. */
export async function isCreator(db: Db, projectId: string, userId: string): Promise<boolean> {
    const [row]: unknown[] = await db.query(
        `SELECT 1 FROM "project" WHERE "id" = $1 AND "createdById" = $2`,
        [projectId, userId],
    );
    return Boolean(row);
}

/**
 * Deletes a project with its documents, their versions and the interviews for new ones. What was tagged with it in
 * the knowledge base stays, without the tag.
 */
export async function deleteProject(
    tx: Db,
    organizationId: string,
    id: string,
    mayRemove: (createdById: string | null) => boolean,
): Promise<"notFound" | "forbidden" | Omit<Changed, "changed">> {
    const row = await lock(tx, organizationId, id);
    if (!row) return "notFound";
    if (!mayRemove(row.createdById)) return "forbidden";
    await tx.query(`DELETE FROM "interview" WHERE "organizationId" = $1 AND "projectId" = ANY($2)`, [
        organizationId,
        [id, `demo/${id}`],
    ]);
    await tx.query(
        `UPDATE "source" SET "projectIds" = array_remove("projectIds", $2)
         WHERE "organizationId" = $1 AND $2 = ANY("projectIds")`,
        [organizationId, id],
    );
    await tx.query(`DELETE FROM "project" WHERE "id" = $1`, [id]);
    return { name: row.name, documentIds: row.documentIds };
}

/** Puts a project away or brings it back; null when there is none. */
export async function setProjectArchived(
    tx: Db,
    organizationId: string,
    id: string,
    archived: boolean,
): Promise<Changed | null> {
    const row = await lock(tx, organizationId, id);
    if (!row) return null;
    const { name, documentIds } = row;
    if (row.archived === archived) return { name, documentIds, changed: false };
    await tx.query(`UPDATE "project" SET "archivedAt" = $2 WHERE "id" = $1`, [
        id,
        archived ? new Date() : null,
    ]);
    return { name, documentIds, changed: true };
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
