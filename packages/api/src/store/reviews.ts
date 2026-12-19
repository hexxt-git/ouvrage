import type { DataSource, QueryRunner } from "typeorm";
import type { AssistantMessage, DocumentKind, DocumentSettings, DocumentStatus } from "@ouvrage/shared";
import type { Db } from "./db.js";
import { UUID } from "./projects.js";

/** A text is read once nobody has changed it for this long, */
export const REVIEW_REST_MS = 4_000;
/** and this long after the first change not read yet at the latest. */
const REVIEW_AT_MOST_MS = 60_000;
const REVIEW_RETRY_MS = 15 * 60_000;

/**
 * When a document is due. `reviewDueAt` holds the latest moment; a short rest brings it forward, except
 * after a failure, which is recognised by a moment further from the last edit than any edit could have put it.
 */
const DUE = `CASE WHEN d."reviewDueAt" <= d."updatedAt" + ${REVIEW_AT_MOST_MS} * interval '1 millisecond'
    THEN LEAST(d."reviewDueAt", d."updatedAt" + ${REVIEW_REST_MS} * interval '1 millisecond')
    ELSE d."reviewDueAt" END`;

const LOCK = `hashtextextended('review/' || d."id"::text, 0)`;

/** Only where the text isn't the one read last. The date is from the server's clock, like `updatedAt`. */
export async function setReviewDue(db: Db, documentId: string, soon: boolean) {
    await db.query(
        `UPDATE "document" SET "reviewDueAt" = LEAST("reviewDueAt", COALESCE($2::timestamptz,
             "updatedAt" + ${REVIEW_AT_MOST_MS} * interval '1 millisecond'))
         WHERE "id" = $1 AND "reviewedRevision" IS DISTINCT FROM "revision"`,
        [documentId, soon ? new Date() : null],
    );
}

/** Due now and read whole, even if this very text was read already; "locked" where nothing is read any more. */
export async function forceReview(db: Db, organizationId: string, documentId: string) {
    const [row]: { locked: boolean }[] = UUID.test(documentId)
        ? await db.query(
              `SELECT d."status" = 'approved' OR p."archivedAt" IS NOT NULL AS "locked"
               FROM "document" d JOIN "project" p ON p."id" = d."projectId"
               WHERE d."id" = $1 AND p."organizationId" = $2 FOR UPDATE OF d`,
              [documentId, organizationId],
          )
        : [];
    if (!row) return "notFound";
    if (row.locked) return "locked";
    await db.query(
        `UPDATE "document" SET "reviewDueAt" = $2, "reviewedRevision" = NULL, "reviewedText" = NULL
         WHERE "id" = $1`,
        [documentId, new Date()],
    );
    return true;
}

const CLAIMABLE = `d."reviewDueAt" IS NOT NULL AND ${DUE} <= $1 AND d."status" <> 'approved' AND p."archivedAt" IS NULL
    AND NOT EXISTS (SELECT 1 FROM "organization_profile" o
                    WHERE o."organizationId" = p."organizationId" AND o."demo")`;

/** More than all processes read at once, or those in progress would hide the next one. */
const LOOKED_AT = 20;

/** Those waiting to be read, the longest waiting first; some may be in progress. */
export async function dueReviews(db: Db): Promise<string[]> {
    const rows: { id: string }[] = await db.query(
        `SELECT d."id" FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         WHERE ${CLAIMABLE} ORDER BY d."reviewDueAt" LIMIT ${LOOKED_AT}`,
        [new Date()],
    );
    return rows.map(({ id }) => id);
}

type DueDocument = {
    id: string;
    organizationId: string;
    projectId: string;
    title: string;
    kind: DocumentKind;
    markdown: string;
    revision: number;
    reviewedText: string | null;
    messages: AssistantMessage[];
    details: DocumentSettings;
    client: string;
};

export type Claim = { document: DueDocument; runner: QueryRunner; release: () => Promise<void> };

/**
 * Takes a document for this process, or answers null when another has it or it is no longer due. The claim is a lock
 * held by one database connection: it goes with the process, and with it everything done through `runner`, so a
 * process that lost its claim can't store anything.
 */
export async function claimReview(db: DataSource, id: string): Promise<Claim | null> {
    const runner = db.createQueryRunner();
    await runner.connect();
    let locked = false;
    const release = async () => {
        try {
            if (locked)
                await runner.query(`SELECT pg_advisory_unlock(${LOCK}) FROM (SELECT $1::uuid AS "id") d`, [
                    id,
                ]);
        } finally {
            await runner.release();
        }
    };
    try {
        const [lock]: { locked: boolean }[] = await runner.query(
            `SELECT pg_try_advisory_lock(${LOCK}) AS "locked" FROM (SELECT $1::uuid AS "id") d`,
            [id],
        );
        locked = lock!.locked;
        const [document]: DueDocument[] = locked
            ? await runner.query(
                  `SELECT d."id", p."organizationId", d."projectId", d."title", d."kind", d."markdown", d."revision",
                          d."reviewedText", d."messages", d."details", p."client"
                   FROM "document" d JOIN "project" p ON p."id" = d."projectId" WHERE ${CLAIMABLE} AND d."id" = $2`,
                  [new Date(), id],
              )
            : [];
        if (document) return { document, runner, release };
    } catch (error) {
        await release().catch(() => {});
        throw error;
    }
    await release();
    return null;
}

/** The text as it stands, held until the transaction ends. */
export async function lockReviewed(tx: Db, id: string) {
    const [row]: { markdown: string; status: DocumentStatus }[] = await tx.query(
        `SELECT "markdown", "status" FROM "document" WHERE "id" = $1 FOR UPDATE`,
        [id],
    );
    return row ?? null;
}

/** `revision`, the text `markdown`, was read; a text that has moved on since waits for its turn again. */
export async function settleReview(tx: Db, id: string, revision: number, markdown: string) {
    await tx.query(
        `UPDATE "document" SET "reviewedRevision" = $2, "reviewedText" = $3,
             "reviewDueAt" = CASE WHEN "revision" = $2 THEN NULL
                                  ELSE "updatedAt" + ${REVIEW_AT_MOST_MS} * interval '1 millisecond' END
         WHERE "id" = $1`,
        [id, revision, markdown],
    );
}

/** After a failure, unless someone has changed the text since. */
export async function postponeReview(db: Db, id: string, revision: number) {
    await db.query(`UPDATE "document" SET "reviewDueAt" = $3 WHERE "id" = $1 AND "revision" = $2`, [
        id,
        revision,
        new Date(Date.now() + REVIEW_RETRY_MS),
    ]);
}

/** Whether document `d` is being read right now: someone holds its lock, and it is still due at `now`. */
export const beingRead = (now: string) => `(d."reviewDueAt" IS NOT NULL AND ${DUE} <= ${now} AND EXISTS (
    SELECT 1 FROM pg_locks l
    WHERE l."locktype" = 'advisory' AND l."objsubid" = 1 AND l."granted"
      AND l."database" = (SELECT "oid" FROM pg_database WHERE "datname" = current_database())
      AND (l."classid"::bigint << 32 | l."objid"::bigint) = ${LOCK}))`;
