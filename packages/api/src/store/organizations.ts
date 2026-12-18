import { randomBytes } from "node:crypto";
import type { MemberRole, OnboardingInput, OrganizationProfileInput } from "@ouvrage/shared";
import type { Db } from "./db.js";
import { returning } from "./db.js";

/** Better Auth's ids: 32 url-safe characters, unguessable, so an invitation id works as its token. */
const newId = () => randomBytes(24).toString("base64url");

function slugFor(name: string) {
    const base = name
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40);
    return `${base || "workspace"}-${randomBytes(3).toString("hex")}`;
}

export type MembershipRow = {
    organizationId: string;
    name: string;
    slug: string;
    role: MemberRole;
};

export async function membershipsOf(db: Db, userId: string): Promise<MembershipRow[]> {
    return db.query(
        `SELECT o."id" AS "organizationId", o."name", o."slug", m."role"
         FROM "member" m JOIN "organization" o ON o."id" = m."organizationId"
         WHERE m."userId" = $1
         ORDER BY o."name", o."createdAt"`,
        [userId],
    );
}

export async function membership(db: Db, userId: string, organizationId: string) {
    const [row]: { id: string; role: MemberRole; jobTitle: string | null; demo: boolean }[] = await db.query(
        `SELECT m."id", m."role", m."jobTitle", COALESCE(p."demo", false) AS "demo"
         FROM "member" m LEFT JOIN "organization_profile" p ON p."organizationId" = m."organizationId"
         WHERE m."userId" = $1 AND m."organizationId" = $2`,
        [userId, organizationId],
    );
    return row ?? null;
}

export async function memberUserIds(db: Db, organizationId: string): Promise<string[]> {
    const rows: { userId: string }[] = await db.query(
        `SELECT "userId" FROM "member" WHERE "organizationId" = $1`,
        [organizationId],
    );
    return rows.map((row) => row.userId);
}

/** Members whose name or address holds `query`. */
export async function searchMembers(
    db: Db,
    organizationId: string,
    query: string,
    limit: number,
): Promise<{ name: string; email: string }[]> {
    return db.query(
        `SELECT u."name", u."email" FROM "member" m JOIN "user" u ON u."id" = m."userId"
         WHERE m."organizationId" = $1
           AND (strpos(lower(u."name"), lower($2)) > 0 OR strpos(lower(u."email"), lower($2)) > 0)
         ORDER BY u."name", u."email" LIMIT $3`,
        [organizationId, query, limit],
    );
}

/** A person whose address is already known to be theirs, signing in with a password. */
export async function createVerifiedUser(
    db: Db,
    input: { name: string; email: string; passwordHash: string },
) {
    const userId = newId();
    await db.query(
        `INSERT INTO "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, true, now(), now())`,
        [userId, input.name, input.email.toLowerCase()],
    );
    await db.query(
        `INSERT INTO "account" ("id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt")
         VALUES ($1, $2, 'credential', $2, $3, now(), now())`,
        [newId(), userId, input.passwordHash],
    );
    return userId;
}

export async function userIdByEmail(db: Db, email: string): Promise<string | null> {
    const [row]: { id: string }[] = await db.query(`SELECT "id" FROM "user" WHERE "email" = $1`, [
        email.toLowerCase(),
    ]);
    return row?.id ?? null;
}

export async function addMember(
    db: Db,
    input: { organizationId: string; userId: string; role: string; jobTitle?: string },
) {
    await db.query(
        `INSERT INTO "member" ("id", "organizationId", "userId", "role", "jobTitle", "createdAt")
         VALUES ($1, $2, $3, $4, $5, now())`,
        [newId(), input.organizationId, input.userId, input.role, input.jobTitle ?? null],
    );
}

/** The workspace, its creator as admin, and its onboarding answers, in one transaction. */
export async function createOrganization(
    db: Db,
    userId: string,
    input: OnboardingInput,
    slug = slugFor(input.name),
) {
    const id = newId();
    await db.query(
        `INSERT INTO "organization" ("id", "name", "slug", "createdAt") VALUES ($1, $2, $3, now())`,
        [id, input.name, slug],
    );
    await addMember(db, { organizationId: id, userId, role: "admin", jobTitle: input.jobTitle });
    await saveProfile(db, id, input.profile);
    return { id };
}

export async function slugTaken(db: Db, slug: string) {
    const rows = await db.query(`SELECT 1 FROM "organization" WHERE "slug" = $1`, [slug]);
    return rows.length > 0;
}

export async function saveProfile(db: Db, organizationId: string, profile: OrganizationProfileInput) {
    await db.query(
        `INSERT INTO "organization_profile"
            ("organizationId", "industries", "goal", "source", "standards", "preset")
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT ("organizationId") DO UPDATE SET
            "industries" = EXCLUDED."industries", "goal" = EXCLUDED."goal",
            "source" = EXCLUDED."source", "standards" = EXCLUDED."standards", "preset" = EXCLUDED."preset",
            "updatedAt" = now()`,
        [organizationId, profile.industries, profile.goal, profile.source, profile.standards, profile.preset],
    );
}

export async function setDemo(db: Db, organizationId: string, demo: boolean) {
    await db.query(
        `UPDATE "organization_profile" SET "demo" = $2, "updatedAt" = now() WHERE "organizationId" = $1`,
        [organizationId, demo],
    );
}

export async function organizationDetails(db: Db, organizationId: string) {
    const [row]: {
        id: string;
        name: string;
        slug: string;
        createdAt: Date;
        industries: string[] | null;
        goal: string | null;
        source: string | null;
        standards: string | null;
        preset: string | null;
        demo: boolean;
    }[] = await db.query(
        `SELECT o."id", o."name", o."slug", o."createdAt",
                p."industries", p."goal", p."source", p."standards", p."preset",
                COALESCE(p."demo", false) AS "demo"
         FROM "organization" o LEFT JOIN "organization_profile" p ON p."organizationId" = o."id"
         WHERE o."id" = $1`,
        [organizationId],
    );
    return row ?? null;
}

export async function setJobTitle(db: Db, userId: string, organizationId: string, jobTitle: string | null) {
    await db.query(`UPDATE "member" SET "jobTitle" = $3 WHERE "userId" = $1 AND "organizationId" = $2`, [
        userId,
        organizationId,
        jobTitle,
    ]);
}

type TeamMemberRow = {
    id: string;
    userId: string;
    name: string;
    email: string;
    image: string | null;
    role: MemberRole;
    jobTitle: string | null;
    createdAt: Date;
};

type InvitationRow = {
    id: string;
    email: string;
    role: MemberRole;
    expiresAt: Date;
    createdAt: Date;
    inviterName: string;
};

export async function team(db: Db, organizationId: string) {
    const members: TeamMemberRow[] = await db.query(
        `SELECT m."id", m."userId", u."name", u."email", u."image", m."role", m."jobTitle", m."createdAt"
         FROM "member" m JOIN "user" u ON u."id" = m."userId"
         WHERE m."organizationId" = $1
         ORDER BY m."createdAt"`,
        [organizationId],
    );
    const invitations: InvitationRow[] = await db.query(
        `SELECT i."id", i."email", COALESCE(i."role", 'member') AS "role", i."expiresAt", i."createdAt",
                u."name" AS "inviterName"
         FROM "invitation" i JOIN "user" u ON u."id" = i."inviterId"
         WHERE i."organizationId" = $1 AND i."status" = 'pending'
         ORDER BY i."createdAt" DESC`,
        [organizationId],
    );
    return { members, invitations };
}

export type InvitationDetails = {
    id: string;
    email: string;
    role: MemberRole;
    status: string;
    expiresAt: Date;
    organizationId: string;
    organizationName: string;
    inviterName: string;
    hasAccount: boolean;
};

export async function invitation(db: Db, id: string): Promise<InvitationDetails | null> {
    const [row]: InvitationDetails[] = await db.query(
        `SELECT i."id", i."email", COALESCE(i."role", 'member') AS "role", i."status", i."expiresAt",
                i."organizationId", o."name" AS "organizationName", u."name" AS "inviterName",
                EXISTS (SELECT 1 FROM "user" x WHERE lower(x."email") = lower(i."email")) AS "hasAccount"
         FROM "invitation" i
         JOIN "organization" o ON o."id" = i."organizationId"
         JOIN "user" u ON u."id" = i."inviterId"
         WHERE i."id" = $1`,
        [id],
    );
    return row ?? null;
}

/**
 * An invited person who had no account: the user (already verified, since the link reached their
 * inbox), their password, their membership, and the invitation marked accepted, all or nothing.
 * Returns null when the invitation was no longer pending.
 */
export async function joinWithNewAccount(
    db: Db,
    input: { invitationId: string; name: string; passwordHash: string },
) {
    const [claimed] = await returning<{ email: string; organizationId: string; role: string | null }>(
        db,
        `UPDATE "invitation" SET "status" = 'accepted'
         WHERE "id" = $1 AND "status" = 'pending' AND "expiresAt" > now()
         RETURNING "email", "organizationId", "role"`,
        [input.invitationId],
    );
    if (!claimed) return null;
    const userId = await createVerifiedUser(db, { ...input, email: claimed.email });
    await addMember(db, {
        organizationId: claimed.organizationId,
        userId,
        role: claimed.role ?? "member",
    });
    return { userId, email: claimed.email.toLowerCase(), organizationId: claimed.organizationId };
}
