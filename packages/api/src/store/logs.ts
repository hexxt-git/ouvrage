import { LOG_PAGE_SIZE, type LogAction, type LogModule } from "@ouvrage/shared";
import type { Db } from "./db.js";

export type NewLog = {
    organizationId: string;
    actor: { id: string; name: string };
    action: LogAction;
    subject?: string | null;
    /** Now, unless given. */
    at?: Date;
};

export async function insertLog(db: Db, { organizationId, actor, action, subject, at }: NewLog) {
    await db.query(
        `INSERT INTO "audit_log" ("organizationId", "actorId", "actorName", "action", "subject", "createdAt")
         VALUES ($1, $2, $3, $4, $5, COALESCE($6, now()))`,
        [organizationId, actor.id, actor.name, action, subject ?? null, at ?? null],
    );
}

type LogRow = {
    id: string;
    actorName: string;
    /** Null once their account is deleted. */
    actorEmail: string | null;
    action: LogAction;
    subject: string | null;
    createdAt: Date;
};

/** One page, newest first, starting below `cursor`, and how many entries match in all. */
export async function logPage(
    db: Db,
    organizationId: string,
    { module, search, cursor }: { module?: LogModule; search?: string; cursor?: string | null },
) {
    const matching = `
        "organizationId" = $1
        AND ($2::text IS NULL OR split_part("action", '.', 1) = $2)
        AND ($3::text IS NULL OR strpos(lower("actorName"), lower($3)) > 0
            OR strpos(lower("subject"), lower($3)) > 0)`;
    const filters = [organizationId, module ?? null, search || null];
    const rows: LogRow[] = await db.query(
        `SELECT "id", "actorName", "action", "subject", "createdAt",
                (SELECT u."email" FROM "user" u WHERE u."id" = "actorId") AS "actorEmail"
         FROM "audit_log"
         WHERE ${matching} AND ($4::bigint IS NULL OR "id" < $4)
         ORDER BY "id" DESC LIMIT ${LOG_PAGE_SIZE + 1}`,
        [...filters, cursor ?? null],
    );
    const [{ total }]: [{ total: number }] = await db.query(
        `SELECT count(*)::int AS "total" FROM "audit_log" WHERE ${matching}`,
        filters,
    );
    const entries = rows.slice(0, LOG_PAGE_SIZE);
    return { entries, total, next: rows.length > LOG_PAGE_SIZE ? entries.at(-1)!.id : null };
}

export async function userName(db: Db, userId: string): Promise<string | null> {
    const [row]: { name: string }[] = await db.query(`SELECT "name" FROM "user" WHERE "id" = $1`, [userId]);
    return row?.name ?? null;
}
