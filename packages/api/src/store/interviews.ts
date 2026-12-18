import type { Person } from "@ouvrage/shared";
import type { Db } from "./db.js";

export type InterviewKey = { organizationId: string; userId: string; projectId: string };

const values = ({ organizationId, userId, projectId }: InterviewKey) => [organizationId, userId, projectId];
const OWN = `"organizationId" = $1 AND "userId" = $2 AND "projectId" = $3`;

export async function interviewState<State extends object>(
    db: Db,
    key: InterviewKey,
): Promise<State | undefined> {
    const [row]: { state: State }[] = await db.query(
        `SELECT "state" FROM "interview" WHERE ${OWN}`,
        values(key),
    );
    return row?.state;
}

/** Holds back other changes to the interview until the transaction ends, whether it is stored yet or not. */
export async function lockInterview(tx: Db, key: InterviewKey) {
    await tx.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
        `interview/${values(key).join("/")}`,
    ]);
}

export async function saveInterviewState(tx: Db, key: InterviewKey, state: object) {
    await tx.query(
        `INSERT INTO "interview" ("organizationId", "userId", "projectId", "state") VALUES ($1, $2, $3, $4)
         ON CONFLICT ("organizationId", "userId", "projectId")
         DO UPDATE SET "state" = EXCLUDED."state", "updatedAt" = now()`,
        [...values(key), JSON.stringify(state)],
    );
}

/** The interviews people have open in a project, with whose each one is. */
export async function projectInterviews<State extends object>(
    db: Db,
    organizationId: string,
    projectId: string,
): Promise<{ userId: string; person: Person; state: State }[]> {
    return db.query(
        `SELECT i."userId", json_build_object('name', u."name", 'email', u."email") AS "person", i."state"
         FROM "interview" i JOIN "user" u ON u."id" = i."userId"
         WHERE i."organizationId" = $1 AND i."projectId" = $2 ORDER BY i."userId"`,
        [organizationId, projectId],
    );
}

/** The members of a workspace who have these addresses. */
export async function userIdsOf(db: Db, organizationId: string, emails: string[]): Promise<string[]> {
    const rows: { id: string }[] = await db.query(
        `SELECT u."id" FROM "user" u JOIN "member" m ON m."userId" = u."id"
         WHERE m."organizationId" = $1 AND u."email" = ANY($2)`,
        [organizationId, emails],
    );
    return rows.map(({ id }) => id);
}

export async function deleteInterview(tx: Db, key: InterviewKey) {
    await tx.query(`DELETE FROM "interview" WHERE ${OWN}`, values(key));
}
