import type {
    AuditDetail,
    AuditFactProposals,
    AuditFacts,
    AuditFieldsFound,
    AuditStatus,
    DocumentStatus,
} from "@ouvrage/shared";
import { returning, type Db } from "./db.js";
import { UUID } from "./projects.js";

export type AuditRow = {
    id: string;
    status: AuditStatus;
    /** The text that was read. */
    markdown: string;
    incomplete: string | null;
    proposals: AuditFactProposals;
    fields: AuditFieldsFound;
    facts: AuditFacts | null;
};

export type AuditedDocument = AuditDetail["document"] & {
    status: DocumentStatus;
    markdown: string;
    archived: boolean;
    reviewed: boolean;
    reviewDueAt: Date | null;
    /** Null when the rules weren't applied to it. */
    audit: AuditRow | null;
};

/** The audit of a document, which starts out being read. */
export async function insertAudit(
    db: Db,
    audit: {
        organizationId: string;
        documentId: string;
        createdById: string;
        name: string;
        key: string;
        mime: string;
        size: number;
        markdown: string;
        incomplete: string | null;
    },
): Promise<string> {
    const [{ id }]: { id: string }[] = await db.query(
        `INSERT INTO "document_audit" ("organizationId", "documentId", "createdById", "name", "key", "mime", "size",
                                       "markdown", "incomplete")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING "id"`,
        [
            audit.organizationId,
            audit.documentId,
            audit.createdById,
            audit.name,
            audit.key,
            audit.mime,
            audit.size,
            audit.markdown,
            audit.incomplete,
        ],
    );
    return id;
}

export async function auditedDocument(
    db: Db,
    organizationId: string,
    documentId: string,
): Promise<AuditedDocument | null> {
    if (!UUID.test(documentId)) return null;
    const [row]: AuditedDocument[] = await db.query(
        `SELECT d."id", d."title", d."kind", d."status", d."markdown", d."reviewDueAt",
                d."reviewedRevision" IS NOT NULL AS "reviewed", p."archivedAt" IS NOT NULL AS "archived",
                json_build_object('id', p."id", 'name', p."name") AS "project",
                CASE WHEN a."id" IS NOT NULL THEN json_build_object('id', a."id", 'status', a."status",
                    'markdown', a."markdown", 'incomplete', a."incomplete", 'proposals', a."proposals",
                    'fields', a."fields", 'facts', a."facts") END AS "audit"
         FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         LEFT JOIN "document_audit" a ON a."documentId" = d."id"
         WHERE p."organizationId" = $1 AND d."id" = $2`,
        [organizationId, documentId],
    );
    return row ?? null;
}

/** Says the text is still being read: one that stays silent was cut off (`failSilentAudits`). */
export async function stillAuditing(db: Db, id: string) {
    await db.query(
        `UPDATE "document_audit" SET "updatedAt" = now() WHERE "id" = $1 AND "status" = 'reading'`,
        [id],
    );
}

/** What came of reading. The first outcome stands: null when there was one already. */
export async function settleAudit(
    db: Db,
    id: string,
    outcome:
        { status: "failed" } | { status: "ready"; proposals: AuditFactProposals; fields: AuditFieldsFound },
): Promise<Pick<AuditRow, "facts"> | null> {
    const ready = outcome.status === "ready" ? outcome : null;
    const [settled] = await returning<Pick<AuditRow, "facts">>(
        db,
        `UPDATE "document_audit"
         SET "status" = $2, "proposals" = COALESCE($3::jsonb, "proposals"),
             "fields" = COALESCE($4::jsonb, "fields"), "updatedAt" = now()
         WHERE "id" = $1 AND "status" = 'reading' RETURNING "facts"`,
        [id, outcome.status, ready && JSON.stringify(ready.proposals), ready && JSON.stringify(ready.fields)],
    );
    return settled ?? null;
}

/** Has the text read again as it stands now. False when it is being read. */
export async function restartAudit(db: Db, id: string, markdown: string): Promise<boolean> {
    const restarted = await returning(
        db,
        `UPDATE "document_audit" SET "status" = 'reading', "markdown" = $2, "updatedAt" = now()
         WHERE "id" = $1 AND "status" <> 'reading' RETURNING "id"`,
        [id, markdown],
    );
    return restarted.length > 0;
}

/** Readings whose process went away: they are not started again, which would pay for the model twice unasked. */
export async function failSilentAudits(
    db: Db,
    silentSeconds: number,
): Promise<{ organizationId: string; documentId: string | null }[]> {
    return returning(
        db,
        `UPDATE "document_audit" SET "status" = 'failed', "updatedAt" = now()
         WHERE "status" = 'reading' AND "updatedAt" < now() - $1 * interval '1 second'
         RETURNING "organizationId", "documentId"`,
        [silentSeconds],
    );
}

export async function confirmAuditFacts(db: Db, id: string, facts: AuditFacts) {
    await db.query(`UPDATE "document_audit" SET "facts" = $2::jsonb, "updatedAt" = now() WHERE "id" = $1`, [
        id,
        JSON.stringify(facts),
    ]);
}

/** For the seed: an audit made some days ago. */
export async function dateAudit(db: Db, id: string, at: Date) {
    await db.query(`UPDATE "document_audit" SET "createdAt" = $2, "updatedAt" = $2 WHERE "id" = $1`, [
        id,
        at,
    ]);
}
