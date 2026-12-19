import {
    AUDIT_PAGE_SIZE,
    type AuditFactProposals,
    type AuditFacts,
    type AuditFieldsFound,
    type AuditStatus,
} from "@ouvrage/shared";
import { returning, type Db } from "./db.js";

export type AuditRow = {
    id: string;
    organizationId: string;
    createdById: string | null;
    name: string;
    key: string;
    mime: string;
    status: AuditStatus;
    title: string | null;
    markdown: string;
    incomplete: string | null;
    proposals: AuditFactProposals;
    fields: AuditFieldsFound;
    facts: AuditFacts | null;
    createdAt: Date;
    /** Null once their account is deleted. */
    creatorName: string | null;
    creatorEmail: string | null;
};

const COLUMNS = `a."id", a."organizationId", a."createdById", a."name", a."key", a."mime", a."status", a."title",
    a."markdown", a."incomplete", a."proposals", a."fields", a."facts", a."createdAt",
    u."name" AS "creatorName", u."email" AS "creatorEmail"`;
const FROM = `"document_audit" a LEFT JOIN "user" u ON u."id" = a."createdById"`;

export async function insertAudit(
    db: Db,
    audit: {
        organizationId: string;
        createdById: string;
        name: string;
        key: string;
        mime: string;
        size: number;
    },
): Promise<string> {
    const [{ id }]: { id: string }[] = await db.query(
        `INSERT INTO "document_audit" ("organizationId", "createdById", "name", "key", "mime", "size")
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING "id"`,
        [audit.organizationId, audit.createdById, audit.name, audit.key, audit.mime, audit.size],
    );
    return id;
}

export async function findAudit(db: Db, organizationId: string, id: string): Promise<AuditRow | null> {
    const [row]: AuditRow[] = await db.query(
        `SELECT ${COLUMNS} FROM ${FROM} WHERE a."organizationId" = $1 AND a."id" = $2`,
        [organizationId, id],
    );
    return row ?? null;
}

/** A cursor is the last row's `createdAt` and id, so rows added meanwhile never shift a page. */
const cursorOf = ({ createdAt, id }: AuditRow) => `${createdAt.toISOString()}_${id}`;

/** One page, newest first. */
export async function auditPage(db: Db, organizationId: string, cursor?: string | null) {
    const [at, id] = cursor ? cursor.split("_") : [null, null];
    const rows: AuditRow[] = await db.query(
        `SELECT ${COLUMNS} FROM ${FROM}
         WHERE a."organizationId" = $1
           AND ($2::timestamptz IS NULL OR (a."createdAt", a."id") < ($2::timestamptz, $3::uuid))
         ORDER BY a."createdAt" DESC, a."id" DESC LIMIT ${AUDIT_PAGE_SIZE + 1}`,
        [organizationId, at, id],
    );
    const page = rows.slice(0, AUDIT_PAGE_SIZE);
    return { rows: page, next: rows.length > AUDIT_PAGE_SIZE ? cursorOf(page.at(-1)!) : null };
}

/** Says the file is still being read: one that stays silent was cut off (`failSilentAudits`). */
export async function stillAuditing(db: Db, id: string) {
    await db.query(
        `UPDATE "document_audit" SET "updatedAt" = now() WHERE "id" = $1 AND "status" = 'reading'`,
        [id],
    );
}

/** What came of reading. The first outcome stands. */
export async function settleAudit(
    db: Db,
    id: string,
    outcome:
        | { status: "failed" }
        | {
              status: "ready";
              title: string;
              markdown: string;
              incomplete: string | null;
              proposals: AuditFactProposals;
              fields: AuditFieldsFound;
          },
): Promise<boolean> {
    // Postgres refuses a null character in text, and files hold some.
    const clean = (text: string) => text.replaceAll("\0", "");
    const ready = outcome.status === "ready" ? outcome : null;
    const settled = await returning(
        db,
        `UPDATE "document_audit"
         SET "status" = $2, "title" = $3, "markdown" = COALESCE($4, "markdown"), "incomplete" = $5,
             "proposals" = COALESCE($6::jsonb, "proposals"), "fields" = COALESCE($7::jsonb, "fields"), "updatedAt" = now()
         WHERE "id" = $1 AND "status" = 'reading' RETURNING "id"`,
        [
            id,
            outcome.status,
            ready && clean(ready.title),
            ready && clean(ready.markdown),
            ready?.incomplete ?? null,
            ready && JSON.stringify(ready.proposals),
            ready && JSON.stringify(ready.fields),
        ],
    );
    return settled.length > 0;
}

/** Readings whose process went away: they are not started again, which would pay for the model twice unasked. */
export async function failSilentAudits(db: Db, silentSeconds: number): Promise<string[]> {
    const failed = await returning<{ organizationId: string }>(
        db,
        `UPDATE "document_audit" SET "status" = 'failed', "updatedAt" = now()
         WHERE "status" = 'reading' AND "updatedAt" < now() - $1 * interval '1 second'
         RETURNING "organizationId"`,
        [silentSeconds],
    );
    return [...new Set(failed.map(({ organizationId }) => organizationId))];
}

export async function confirmAuditFacts(db: Db, organizationId: string, id: string, facts: AuditFacts) {
    const changed = await returning(
        db,
        `UPDATE "document_audit" SET "facts" = $3::jsonb, "updatedAt" = now()
         WHERE "organizationId" = $1 AND "id" = $2 AND "status" = 'ready' RETURNING "id"`,
        [organizationId, id, JSON.stringify(facts)],
    );
    return changed.length > 0;
}

/** For the seed: an audit made some days ago. */
export async function dateAudit(db: Db, id: string, at: Date) {
    await db.query(`UPDATE "document_audit" SET "createdAt" = $2, "updatedAt" = $2 WHERE "id" = $1`, [
        id,
        at,
    ]);
}

export async function deleteAudit(db: Db, organizationId: string, id: string) {
    await db.query(`DELETE FROM "document_audit" WHERE "organizationId" = $1 AND "id" = $2`, [
        organizationId,
        id,
    ]);
}
