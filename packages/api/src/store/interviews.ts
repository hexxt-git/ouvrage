import { FIRST_INTERVIEW, type Person } from "@ouvrage/shared";
import type { Db } from "./db.js";

export type InterviewKey = {
    organizationId: string;
    userId: string;
    projectId: string;
    /** Which of the person's interviews in the project. */
    interviewId: string;
};

/** What the column `projectId` holds: the project, then the interview unless it is the first. */
const placeOf = ({ projectId, interviewId }: Pick<InterviewKey, "projectId" | "interviewId">) =>
    interviewId === FIRST_INTERVIEW ? projectId : `${projectId}/${interviewId}`;
const DEMO = "demo/";
function fromPlace(place: string) {
    const demo = place.startsWith(DEMO);
    const [projectId = "", interviewId = FIRST_INTERVIEW] = place.slice(demo ? DEMO.length : 0).split("/");
    return { demo, projectId, interviewId };
}

const values = (key: InterviewKey) => [key.organizationId, key.userId, placeOf(key)];
export const idOf = (key: InterviewKey) => values(key).join("/");
/** A workspace can stop being a demo, or become one: its scripted interviews are beside the others. */
export const demoKey = (key: InterviewKey): InterviewKey => ({ ...key, projectId: DEMO + key.projectId });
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
    await tx.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [`interview/${idOf(key)}`]);
}

export async function saveInterviewState(tx: Db, key: InterviewKey, state: object) {
    await tx.query(
        `INSERT INTO "interview" ("organizationId", "userId", "projectId", "state") VALUES ($1, $2, $3, $4)
         ON CONFLICT ("organizationId", "userId", "projectId")
         DO UPDATE SET "state" = EXCLUDED."state", "updatedAt" = now()`,
        [...values(key), JSON.stringify(state)],
    );
}

/** Those one person has open in the workspace, the last touched first. `demo`: the scripted ones, or the others. */
export async function ownInterviews<State extends object>(
    db: Db,
    { organizationId, userId }: Pick<InterviewKey, "organizationId" | "userId">,
    demo: boolean,
): Promise<{ projectId: string; interviewId: string; state: State }[]> {
    const rows: { place: string; state: State }[] = await db.query(
        `SELECT "projectId" AS "place", "state" FROM "interview"
         WHERE "organizationId" = $1 AND "userId" = $2 ORDER BY "updatedAt" DESC`,
        [organizationId, userId],
    );
    return rows
        .map(({ place, state }) => ({ ...fromPlace(place), state }))
        .filter((row) => row.demo === demo);
}

/** The projects where a question sent to this address may wait for its answer. */
export async function projectsAsking(db: Db, organizationId: string, email: string): Promise<string[]> {
    const rows: { id: string }[] = await db.query(
        `SELECT DISTINCT split_part(i."projectId", '/', 1) AS "id" FROM "interview" i
         WHERE i."organizationId" = $1 AND i."projectId" NOT LIKE 'demo/%'
           AND jsonb_path_exists(i."state"::jsonb, '$.steps[*].assignees[*] ? (@.email == $email)', $2::jsonb)`,
        [organizationId, JSON.stringify({ email })],
    );
    return rows.map(({ id }) => id);
}

/** The interviews people have open in a project, with whose each one is. */
export async function projectInterviews<State extends object>(
    db: Db,
    organizationId: string,
    projectId: string,
): Promise<{ userId: string; interviewId: string; person: Person; state: State }[]> {
    const rows: { userId: string; place: string; person: Person; state: State }[] = await db.query(
        `SELECT i."userId", i."projectId" AS "place", json_build_object('name', u."name", 'email', u."email") AS "person", i."state"
         FROM "interview" i JOIN "user" u ON u."id" = i."userId"
         WHERE i."organizationId" = $1 AND split_part(i."projectId", '/', 1) = $2
         ORDER BY i."userId", i."projectId"`,
        [organizationId, projectId],
    );
    return rows.map(({ place, ...row }) => ({ ...row, interviewId: fromPlace(place).interviewId }));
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

/** Every interview of a project, a demo's included. */
export async function deleteProjectInterviews(tx: Db, organizationId: string, projectId: string) {
    await tx.query(
        `DELETE FROM "interview"
         WHERE "organizationId" = $1 AND split_part(regexp_replace("projectId", '^demo/', ''), '/', 1) = $2`,
        [organizationId, projectId],
    );
}

/** What was still to be found out for a document. */
export async function deleteDocumentQuestions(tx: Db, organizationId: string, documentId: string) {
    await tx.query(`DELETE FROM "interview" WHERE "organizationId" = $1 AND "state" ->> 'documentId' = $2`, [
        organizationId,
        documentId,
    ]);
}

export async function deleteInterview(tx: Db, key: InterviewKey) {
    await tx.query(`DELETE FROM "interview" WHERE ${OWN}`, values(key));
}
