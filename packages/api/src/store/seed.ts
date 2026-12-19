import type { AssistantMessage, DocumentKind, DocumentSettings, DocumentStatus } from "@ouvrage/shared";
import type { Db } from "./db.js";

/** What the seed writes with dates in the past; the app itself never does. */

export async function organizationIdBySlug(db: Db, slug: string): Promise<string | null> {
    const [row]: { id: string }[] = await db.query(`SELECT "id" FROM "organization" WHERE "slug" = $1`, [
        slug,
    ]);
    return row?.id ?? null;
}

/** Which of these the workspace was given already, whatever became of them since: its log remembers. */
export async function alreadyAdded(
    db: Db,
    organizationId: string,
    action: "project.created" | "document.created" | "knowledge.added",
    subjects: string[],
): Promise<Set<string>> {
    const rows: { subject: string }[] = await db.query(
        `SELECT DISTINCT "subject" FROM "audit_log"
         WHERE "organizationId" = $1 AND "action" = $2 AND "subject" = ANY($3)`,
        [organizationId, action, subjects],
    );
    return new Set(rows.map(({ subject }) => subject));
}

export async function projectIdsByName(db: Db, organizationId: string, names: string[]): Promise<string[]> {
    const rows: { id: string }[] = await db.query(
        `SELECT "id" FROM "project" WHERE "organizationId" = $1 AND "name" = ANY($2)`,
        [organizationId, names],
    );
    return rows.map(({ id }) => id);
}

export const documentsOf = (
    db: Db,
    projectId: string,
): Promise<{ id: string; title: string; kind: DocumentKind }[]> =>
    db.query(`SELECT "id", "title", "kind" FROM "document" WHERE "projectId" = $1`, [projectId]);

/** A file or a note that was read some time ago. */
export async function dateSource(tx: Db, id: string, { at, summary }: { at: Date; summary: string }) {
    await tx.query(`UPDATE "source" SET "createdAt" = $2, "updatedAt" = $2, "summary" = $3 WHERE "id" = $1`, [
        id,
        at,
        summary,
    ]);
}

export async function dateProject(tx: Db, id: string, at: Date) {
    await tx.query(`UPDATE "project" SET "createdAt" = $2 WHERE "id" = $1`, [id, at]);
}

/** Moves the creation of the workspace and the arrival of these people back to `at`, in the log too. */
export async function dateWorkspace(tx: Db, organizationId: string, userIds: string[], at: Date) {
    await tx.query(`UPDATE "organization" SET "createdAt" = $2 WHERE "id" = $1`, [organizationId, at]);
    await tx.query(
        `UPDATE "member" SET "createdAt" = $3::timestamptz + array_position($2::text[], "userId") * interval '1 minute'
         WHERE "organizationId" = $1 AND "userId" = ANY($2)`,
        [organizationId, userIds, at],
    );
    await tx.query(
        `UPDATE "audit_log" SET "createdAt" = $3::timestamptz + array_position($2::text[], "actorId") * interval '1 minute'
         WHERE "organizationId" = $1 AND "actorId" = ANY($2) AND "action" IN ('workspace.created', 'team.joined')`,
        [organizationId, userIds, at],
    );
}

/** The last version is the text as it stands; it counts as read by the review, so the model isn't called for it. */
export async function insertPastDocument(
    tx: Db,
    {
        projectId,
        title,
        kind,
        status,
        suggestions,
        messages,
        details,
        versions,
    }: {
        projectId: string;
        title: string;
        kind: DocumentKind;
        status: DocumentStatus;
        suggestions: string[];
        messages: AssistantMessage[];
        details: DocumentSettings;
        versions: { markdown: string; editorId: string; savedAt: Date }[];
    },
): Promise<string> {
    const last = versions.at(-1)!;
    const [created]: { id: string }[] = await tx.query(
        `INSERT INTO "document" ("projectId", "title", "kind", "status", "markdown", "revision", "reviewedRevision", "reviewedText",
                                 "suggestions", "updatedById", "updatedAt", "createdAt", "messages", "details")
         VALUES ($1, $2, $3, $4, $5, $6, $6, $5, $7::jsonb, $8, $9, $10, $11::jsonb, $12::jsonb) RETURNING "id"`,
        [
            projectId,
            title,
            kind,
            status,
            last.markdown,
            versions.length,
            JSON.stringify(suggestions),
            last.editorId,
            last.savedAt,
            versions[0]!.savedAt,
            JSON.stringify(messages),
            JSON.stringify(details),
        ],
    );
    for (const { markdown, editorId, savedAt } of versions)
        await tx.query(
            `INSERT INTO "document_version" ("documentId", "markdown", "editorIds", "savedAt") VALUES ($1, $2, $3, $4)`,
            [created!.id, markdown, [editorId], savedAt],
        );
    return created!.id;
}

/** The log is read by id: gives the ids of a workspace's entries out again in the order of their dates. */
export async function sortLog(tx: Db, organizationId: string) {
    // Through negative ids, as the primary key is checked row by row.
    await tx.query(`UPDATE "audit_log" SET "id" = -"id" WHERE "organizationId" = $1`, [organizationId]);
    await tx.query(
        `WITH entry AS (
             SELECT "id", row_number() OVER (ORDER BY "createdAt", "id" DESC) AS "place",
                    row_number() OVER (ORDER BY "id" DESC) AS "rank"
             FROM "audit_log" WHERE "organizationId" = $1 AND "id" < 0)
         UPDATE "audit_log" l SET "id" = -taken."id"
         FROM entry JOIN entry taken ON taken."rank" = entry."place" WHERE l."id" = entry."id"`,
        [organizationId],
    );
}
