import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { verifyPassword } from "better-auth/crypto";
import { createDataSource, SEED_PEOPLE, seedWorkspace } from "../dist/index.js";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";
const slug = `seed-${randomUUID()}`;
const emails = SEED_PEOPLE.map(({ email }) => email);

let db;

const clean = async () => {
    await db.query(`DELETE FROM "organization" WHERE "slug" = $1`, [slug]);
    await db.query(`DELETE FROM "user" WHERE "email" = ANY($1)`, [emails]);
};

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    await db.runMigrations({ transaction: "each" });
    await clean();
});

after(async () => {
    if (skip) return;
    await clean();
    await db.destroy();
});

const members = () =>
    db.query(
        `SELECT u."email", u."emailVerified", a."password", m."role"
         FROM "member" m JOIN "organization" o ON o."id" = m."organizationId"
         JOIN "user" u ON u."id" = m."userId" JOIN "account" a ON a."userId" = u."id"
         WHERE o."slug" = $1`,
        [slug],
    );

test("the seed creates the workspace, its people and its log, once", { skip }, async () => {
    assert.equal(await seedWorkspace(db, "Passw0rd!", slug), true);
    assert.equal(await seedWorkspace(db, "Passw0rd!", slug), false);

    const people = await members();
    assert.deepEqual(people.map(({ email }) => email).sort(), [...emails].sort());
    assert.ok(people.every(({ emailVerified }) => emailVerified));
    assert.ok(await verifyPassword({ hash: people[0].password, password: "Passw0rd!" }));

    const log = await db.query(
        `SELECT l."action" FROM "audit_log" l JOIN "organization" o ON o."id" = l."organizationId"
         WHERE o."slug" = $1 ORDER BY l."id"`,
        [slug],
    );
    assert.deepEqual(
        log.map(({ action }) => action),
        ["workspace.created", ...emails.slice(1).map(() => "team.joined")],
    );
});

test("seeding again after the workspace is deleted reuses its people", { skip }, async () => {
    await db.query(`DELETE FROM "organization" WHERE "slug" = $1`, [slug]);
    assert.equal(await seedWorkspace(db, "Passw0rd!", slug), true);
    assert.equal((await members()).length, emails.length);
});
