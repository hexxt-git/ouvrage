import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
    appRouter,
    codeEmail,
    createCallerFactory,
    createDataSource,
    invitationEmail,
} from "../dist/index.js";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db;
const founder = `test-${randomUUID()}`;
const outsider = `test-${randomUUID()}`;
const invitee = `invitee-${randomUUID()}@example.com`;
const organizations = [];

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    await db.runMigrations({ transaction: "each" });
    for (const id of [founder, outsider]) {
        await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, 'T', $2)`, [
            id,
            `${id}@example.com`,
        ]);
    }
});

after(async () => {
    if (skip) return;
    await db.query(`DELETE FROM "organization" WHERE "id" = ANY($1)`, [organizations]);
    await db.query(`DELETE FROM "user" WHERE "id" = ANY($1) OR "email" = $2`, [[founder, outsider], invitee]);
    await db.destroy();
});

const caller = (id, activeOrganizationId = null) =>
    createCallerFactory(appRouter)({
        db,
        session: id && { user: { id, email: `${id}@example.com`, name: "T" }, activeOrganizationId },
        storage: {},
        agent: { configured: () => true },
    });

const onboarding = {
    name: "Sonatrach Études",
    jobTitle: "Head of procurement",
    profile: {
        industries: ["energy", "public"],
        goal: "tenders",
        source: null,
        standards: "builtin",
        preset: "procurement",
    },
};

test("onboarding creates a workspace with its creator as admin and its profile", { skip }, async () => {
    const { id } = await caller(founder).organizations.create(onboarding);
    organizations.push(id);

    const { memberships } = await caller(founder).organizations.mine();
    assert.deepEqual(
        memberships.map(({ organizationId, role, name }) => ({ organizationId, role, name })),
        [{ organizationId: id, role: "admin", name: "Sonatrach Études" }],
    );
    const current = await caller(founder, id).organizations.current();
    assert.equal(current.role, "admin");
    assert.equal(current.jobTitle, "Head of procurement");
    assert.deepEqual(current.industries, ["energy", "public"]);
    assert.equal(current.preset, "procurement");
    assert.match(current.slug, /^sonatrach-etudes-[0-9a-f]{6}$/);
});

test("a preset is required unless the workspace starts from its own templates", { skip }, async () => {
    const profile = { ...onboarding.profile, standards: "custom" };
    await assert.rejects(caller(founder).organizations.create({ ...onboarding, profile }), {
        code: "BAD_REQUEST",
    });
});

test("someone outside a workspace cannot read it, even with it set as active", { skip }, async () => {
    const [id] = organizations;
    await assert.rejects(caller(outsider, id).organizations.team(), { code: "FORBIDDEN" });
    await assert.rejects(caller(outsider, id).organizations.current(), { code: "FORBIDDEN" });
});

test("an invited person without an account joins with a password, once", { skip }, async () => {
    const [organizationId] = organizations;
    const id = randomUUID();
    await db.query(
        `INSERT INTO "invitation" ("id", "organizationId", "email", "role", "status", "expiresAt", "inviterId")
         VALUES ($1, $2, $3, 'member', 'pending', now() + interval '1 day', $4)`,
        [id, organizationId, invitee, founder],
    );

    const details = await caller(null).invitations.get({ id });
    assert.equal(details.organizationName, "Sonatrach Études");
    assert.equal(details.hasAccount, false);
    assert.equal(details.expired, false);
    assert.equal("organizationId" in details, false);

    assert.deepEqual(
        await caller(null).invitations.join({ id, name: "Amina", password: "Correct horse 1!" }),
        {
            email: invitee,
        },
    );
    const [user] = await db.query(
        `SELECT u."emailVerified", a."password" IS NOT NULL AS "hasPassword", m."role"
         FROM "user" u JOIN "account" a ON a."userId" = u."id" JOIN "member" m ON m."userId" = u."id"
         WHERE u."email" = $1`,
        [invitee],
    );
    assert.deepEqual(user, { emailVerified: true, hasPassword: true, role: "member" });

    await assert.rejects(caller(null).invitations.join({ id, name: "Amina", password: "Correct horse 1!" }), {
        code: "CONFLICT",
    });
    const { members, invitations } = await caller(founder, organizationId).organizations.team();
    assert.equal(members.length, 2);
    assert.equal(invitations.length, 0);
});

test("an expired invitation cannot be used", { skip }, async () => {
    const [organizationId] = organizations;
    const id = randomUUID();
    await db.query(
        `INSERT INTO "invitation" ("id", "organizationId", "email", "role", "status", "expiresAt", "inviterId")
         VALUES ($1, $2, $3, 'member', 'pending', now() - interval '1 minute', $4)`,
        [id, organizationId, `late-${randomUUID()}@example.com`, founder],
    );
    assert.equal((await caller(null).invitations.get({ id })).expired, true);
    await assert.rejects(caller(null).invitations.join({ id, name: "Late", password: "Correct horse 1!" }), {
        code: "PRECONDITION_FAILED",
    });
});

test("an admin turns the demo on and off", { skip }, async () => {
    const [organizationId] = organizations;
    const admin = caller(founder, organizationId);
    assert.equal((await admin.organizations.current()).demo, false);
    await admin.organizations.setDemo({ demo: true });
    assert.equal((await admin.organizations.current()).demo, true);
    assert.ok((await admin.projects.list({})).entries.length);
    await admin.organizations.setDemo({ demo: false });
    assert.deepEqual(
        (await admin.projects.recent()).filter(({ id }) => id === "atlas"),
        [],
    );
    const actions = (await admin.logs.list({ area: "workspace" })).entries.map(({ action }) => action);
    assert.deepEqual(actions.slice(0, 2), ["workspace.demoOff", "workspace.demoOn"]);
});

test("only admins change the workspace profile", { skip }, async () => {
    const [organizationId] = organizations;
    const [{ id: memberId }] = await db.query(`SELECT "id" FROM "user" WHERE "email" = $1`, [invitee]);
    await assert.rejects(
        caller(memberId, organizationId).organizations.updateProfile({
            ...onboarding.profile,
            goal: "speed",
        }),
        { code: "FORBIDDEN" },
    );
    await caller(founder, organizationId).organizations.updateProfile({
        ...onboarding.profile,
        goal: "speed",
    });
    assert.equal((await caller(founder, organizationId).organizations.current()).goal, "speed");
});

test("emails are written in the reader's language and escape what people typed", () => {
    const fr = invitationEmail({
        locale: "fr",
        to: "a@example.com",
        organizationName: "<b>Acme</b>",
        inviterName: "Ada\nLovelace",
        role: "admin",
        url: "https://ouvrage.hexxt.dev/app/invite/x",
        days: 7,
    });
    assert.match(fr.subject, /^Ada Lovelace vous invite à rejoindre <b>Acme<\/b> sur Ouvrage$/);
    assert.doesNotMatch(fr.html, /<b>Acme<\/b>/);
    assert.match(fr.html, /administrateur/);
    assert.match(fr.html, /choisirez un mot de passe/);
    const en = codeEmail({ locale: "en", to: "a@example.com", otp: "123456", purpose: "reset", minutes: 10 });
    assert.match(en.subject, /123456/);
    assert.match(en.html, /new password/);
});
