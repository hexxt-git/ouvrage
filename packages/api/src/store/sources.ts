import type { Person, SourceDetails, SourceStatus, SourceSummary } from "@ouvrage/shared";
import { returning, type Db } from "./db.js";
import { UUID } from "./projects.js";

const READABLE = `s."organizationId" = $1 AND s."status" = 'ready'`;

const PROJECTS = `(SELECT COALESCE(json_agg(json_build_object('id', p."id", 'name', p."name") ORDER BY p."name"), '[]')
    FROM "project" p WHERE p."organizationId" = s."organizationId" AND p."id"::text = ANY(s."projectIds")) AS "projects"`;

export async function sourceTexts(
    db: Db,
    organizationId: string,
): Promise<
    (Pick<SourceDetails, "id" | "title" | "summary" | "markdown" | "projects"> & { projectIds: string[] })[]
> {
    return db.query(
        `SELECT s."id", s."title", s."summary", s."markdown", s."projectIds", ${PROJECTS} FROM "source" s WHERE ${READABLE}
         ORDER BY s."createdAt", s."id"`,
        [organizationId],
    );
}

export async function sourceText(
    db: Db,
    organizationId: string,
    id: string,
): Promise<{ title: string; markdown: string } | null> {
    if (!UUID.test(id)) return null;
    const [row]: { title: string; markdown: string }[] = await db.query(
        `SELECT s."title", s."markdown" FROM "source" s WHERE ${READABLE} AND s."id" = $2`,
        [organizationId, id],
    );
    return row ?? null;
}

/** Changes whenever what the library says does. */
export async function libraryVersion(db: Db, organizationId: string): Promise<string> {
    const [row]: { version: string }[] = await db.query(
        `SELECT concat(count(*), '/', max(s."updatedAt"), '/', max(s."createdAt")) AS "version" FROM "source" s
         WHERE ${READABLE}`,
        [organizationId],
    );
    return row!.version;
}

type Row = Omit<SourceSummary, "file" | "addedBy"> & {
    fileName: string | null;
    mime: string | null;
    size: number | null;
    addedBy: Person | null;
    createdById: string | null;
    projectIds: string[];
};

const SUMMARY = `s."id", s."title", s."summary", s."status", s."createdAt", s."updatedAt", s."fileName", s."mime",
    s."size", s."createdById", s."projectIds", ${PROJECTS},
    CASE WHEN u."id" IS NULL THEN NULL ELSE json_build_object('name', u."name", 'email', u."email") END AS "addedBy"`;

const toSummary = <T extends Row>({ fileName, mime, size, ...row }: T) => ({
    ...row,
    file: fileName === null ? null : { name: fileName, mime: mime ?? "", size: size ?? 0 },
});

/** A source as a list shows it, and whose it is. */
export type ListedSource = SourceSummary & { createdById: string | null; projectIds: string[] };

/** The company's knowledge base, the newest first. */
export async function librarySources(db: Db, organizationId: string): Promise<ListedSource[]> {
    const rows: Row[] = await db.query(
        `SELECT ${SUMMARY} FROM "source" s LEFT JOIN "user" u ON u."id" = s."createdById"
         WHERE s."organizationId" = $1 ORDER BY s."createdAt" DESC, s."id"`,
        [organizationId],
    );
    return rows.map(toSummary);
}

/** A page of it, after the source `cursor`, with how many there are in all. `projectId` keeps what is tagged with it. */
export async function librarySourcePage(
    db: Db,
    organizationId: string,
    { projectId, cursor, limit }: { projectId?: string; cursor?: string | null; limit: number },
): Promise<{ entries: ListedSource[]; next: string | null; total: number }> {
    const [rows, [count]]: [Row[], { total: number }[]] = await Promise.all([
        db.query(
            `SELECT ${SUMMARY} FROM "source" s LEFT JOIN "user" u ON u."id" = s."createdById"
             LEFT JOIN "source" last ON last."id" = $2 AND last."organizationId" = $1
             WHERE s."organizationId" = $1 AND ($4::text IS NULL OR $4 = ANY(s."projectIds"))
               AND ($2::uuid IS NULL OR s."createdAt" < last."createdAt"
                    OR (s."createdAt" = last."createdAt" AND s."id" > last."id"))
             ORDER BY s."createdAt" DESC, s."id" LIMIT $3`,
            [organizationId, cursor ?? null, limit + 1, projectId ?? null],
        ),
        db.query(
            `SELECT count(*)::int AS "total" FROM "source" s
             WHERE s."organizationId" = $1 AND ($2::text IS NULL OR $2 = ANY(s."projectIds"))`,
            [organizationId, projectId ?? null],
        ),
    ]);
    const entries = rows.slice(0, limit).map(toSummary);
    return { entries, next: rows.length > limit ? entries.at(-1)!.id : null, total: count!.total };
}

/** What is tagged with a project, the newest first. */
export async function projectSources(
    db: Db,
    organizationId: string,
    projectId: string,
): Promise<ListedSource[]> {
    const rows: Row[] = await db.query(
        `SELECT ${SUMMARY} FROM "source" s LEFT JOIN "user" u ON u."id" = s."createdById"
         WHERE s."organizationId" = $1 AND $2 = ANY(s."projectIds")
         ORDER BY s."createdAt" DESC, s."id"`,
        [organizationId, projectId],
    );
    return rows.map(toSummary);
}

export type StoredSource = SourceDetails & {
    key: string | null;
    createdById: string | null;
    projectIds: string[];
};

export async function findSource(db: Db, organizationId: string, id: string): Promise<StoredSource | null> {
    if (!UUID.test(id)) return null;
    const [row]: (Row & Pick<StoredSource, "markdown" | "key">)[] = await db.query(
        `SELECT ${SUMMARY}, s."markdown", s."key"
         FROM "source" s LEFT JOIN "user" u ON u."id" = s."createdById"
         WHERE s."organizationId" = $1 AND s."id" = $2`,
        [organizationId, id],
    );
    return row ? toSummary(row) : null;
}

export async function insertSource(
    db: Db,
    source: {
        organizationId: string;
        createdById: string;
        projectIds: string[];
        title: string;
        file: { key: string; name: string; mime: string; size: number } | null;
        status: SourceStatus;
        markdown: string;
    },
): Promise<string> {
    const { file } = source;
    const [created]: { id: string }[] = await db.query(
        `INSERT INTO "source" ("organizationId", "createdById", "projectIds", "title", "key", "fileName",
                               "mime", "size", "status", "markdown")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING "id"`,
        [
            source.organizationId,
            source.createdById,
            source.projectIds,
            source.title,
            file?.key ?? null,
            file?.name ?? null,
            file?.mime ?? null,
            file?.size ?? null,
            source.status,
            source.markdown,
        ],
    );
    return created!.id;
}

/** False when the source is gone, or when `from` is given and it is in another state. */
export async function startReadingSource(db: Db, id: string, from?: SourceStatus[]): Promise<boolean> {
    const started = await returning(
        db,
        `UPDATE "source" SET "status" = 'reading', "updatedAt" = now()
         WHERE "id" = $1 AND ($2::text[] IS NULL OR "status" = ANY($2)) RETURNING "id"`,
        [id, from ?? null],
    );
    return started.length > 0;
}

/** Says that a file is still being read: one that stays silent is taken over by `takeSilentSource`. */
export async function stillReading(db: Db, id: string) {
    await db.query(`UPDATE "source" SET "updatedAt" = now() WHERE "id" = $1 AND "status" = 'reading'`, [id]);
}

/** One file whose reading stopped without an outcome. Two processes never get the same one. */
export async function takeSilentSource(
    db: Db,
    silentSeconds: number,
): Promise<{ id: string; organizationId: string; ageSeconds: number } | null> {
    const [taken] = await returning<{ id: string; organizationId: string; ageSeconds: number }>(
        db,
        `UPDATE "source" SET "updatedAt" = now() WHERE "id" = (
             SELECT s."id" FROM "source" s
             WHERE s."status" = 'reading' AND s."updatedAt" < now() - $1 * interval '1 second'
             ORDER BY s."updatedAt" LIMIT 1 FOR UPDATE SKIP LOCKED)
         RETURNING "id", "organizationId", extract(epoch FROM now() - "createdAt")::float8 AS "ageSeconds"`,
        [silentSeconds],
    );
    return taken ?? null;
}

/** What became of reading a file. The first outcome stands. */
export async function settleSource(
    db: Db,
    id: string,
    { status, markdown = "", summary = "" }: { status: SourceStatus; markdown?: string; summary?: string },
) {
    // Postgres refuses a null character in text, and files hold some.
    const clean = (text: string) => text.replaceAll("\0", "");
    await db.query(
        `UPDATE "source" SET "status" = $2, "markdown" = $3, "summary" = $4, "updatedAt" = now()
         WHERE "id" = $1 AND "status" = 'reading'`,
        [id, status, clean(markdown), clean(summary)],
    );
}

export async function updateSource(
    db: Db,
    organizationId: string,
    id: string,
    { title, markdown }: { title: string; markdown?: string },
) {
    await db.query(
        `UPDATE "source" SET "title" = $3, "markdown" = COALESCE($4, "markdown"), "updatedAt" = now()
         WHERE "organizationId" = $1 AND "id" = $2`,
        [organizationId, id, title, markdown ?? null],
    );
}

export async function tagSource(db: Db, organizationId: string, id: string, projectIds: string[]) {
    await db.query(
        `UPDATE "source" SET "projectIds" = $3, "updatedAt" = now() WHERE "organizationId" = $1 AND "id" = $2`,
        [organizationId, id, projectIds],
    );
}

/** `key` is the stored file nothing needs any more. */
export async function deleteSource(
    db: Db,
    organizationId: string,
    id: string,
): Promise<{ title: string; key: string | null } | null> {
    if (!UUID.test(id)) return null;
    const [gone] = await returning<{ title: string; key: string | null }>(
        db,
        `DELETE FROM "source" WHERE "organizationId" = $1 AND "id" = $2 RETURNING "title", "key"`,
        [organizationId, id],
    );
    if (!gone?.key) return gone ?? null;
    const shared = await db.query(`SELECT 1 FROM "source" WHERE "key" = $1 LIMIT 1`, [gone.key]);
    return { title: gone.title, key: shared.length ? null : gone.key };
}
