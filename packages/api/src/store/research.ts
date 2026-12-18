import type { Research } from "@ouvrage/shared";
import type { Db } from "./db.js";

/** Past the longest a run can take: whoever was reading is gone. */
const SILENT_SECONDS = 150;

/** Starts one over: a person has a single one, and a late result of the one before finds nowhere to go. */
export async function startResearch(db: Db, userId: string, website: string): Promise<string> {
    const [row]: { id: string }[] = await db.query(
        `INSERT INTO "company_research" ("userId", "website") VALUES ($1, $2)
         ON CONFLICT ("userId") DO UPDATE SET "id" = gen_random_uuid(), "website" = EXCLUDED."website",
            "status" = 'reading', "pages" = '{}', "company" = NULL, "createdAt" = now()
         RETURNING "id"`,
        [userId, website],
    );
    return row!.id;
}

export async function findResearch(db: Db, userId: string, website: string): Promise<Research | null> {
    const [row]: Research[] = await db.query(
        `SELECT CASE WHEN "status" = 'reading' AND "createdAt" < now() - $3 * interval '1 second'
                     THEN 'failed' ELSE "status" END AS "status", "pages", "company"
         FROM "company_research" WHERE "userId" = $1 AND "website" = $2`,
        [userId, website, SILENT_SECONDS],
    );
    return row ?? null;
}

export async function addResearchPage(db: Db, id: string, title: string) {
    await db.query(`UPDATE "company_research" SET "pages" = array_append("pages", $2) WHERE "id" = $1`, [
        id,
        title,
    ]);
}

export async function settleResearch(db: Db, id: string, company: Research["company"]) {
    await db.query(`UPDATE "company_research" SET "status" = $2, "company" = $3 WHERE "id" = $1`, [
        id,
        company ? "ready" : "failed",
        company && JSON.stringify(company),
    ]);
}

export async function deleteResearch(db: Db, userId: string) {
    await db.query(`DELETE FROM "company_research" WHERE "userId" = $1`, [userId]);
}
