import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { verifyPassword } from "better-auth/crypto";
import { createDataSource, SEED_PEOPLE, seedContent, seedWorkspace } from "../dist/index.js";
import { openIn, readText, stands } from "../dist/issues.js";
import { auditReport, proposedFacts, readImageAddress } from "@ouvrage/shared";
import { SEED_SOURCES } from "../dist/seed-knowledge.js";
import { SEED_PROJECTS } from "../dist/seed-projects.js";
import { librarySources } from "../dist/store/sources.js";
import { waitingQuestions } from "../dist/interview/sent.js";
import { findDocument } from "../dist/store/documents.js";
import { projectPage } from "../dist/store/projects.js";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";
const slug = `seed-${randomUUID()}`;
const emails = SEED_PEOPLE.map(({ email }) => email);

let db;
const files = new Map();
const storage = { put: async (key, bytes) => void files.set(key, bytes) };

const clean = async () => {
    await db.query(`DELETE FROM "organization" WHERE "slug" = $1`, [slug]);
    await db.query(`DELETE FROM "user" WHERE "email" = ANY($1)`, [emails]);
};

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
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

test("every seeded version differs from the one before, and every issue stands in its text", () => {
    for (const { documents } of SEED_PROJECTS)
        for (const { title, versions, issues = [] } of documents) {
            versions
                .slice(1)
                .forEach(({ markdown }, index) => assert.notEqual(markdown, versions[index].markdown, title));
            const text = readText(versions.at(-1).markdown);
            for (const issue of issues) {
                assert.ok(stands(text, issue), issue.summary);
                if (!issue.against) continue;
                const other = documents.find((document) => document.title === issue.against.title);
                const otherText = readText(other.versions.at(-1).markdown);
                assert.ok(stands(otherText, issue.against), issue.summary);
            }
        }
});

test("every edit the seeded assistant proposes has its place in the text", () => {
    for (const { documents } of SEED_PROJECTS)
        for (const { versions, messages = [] } of documents)
            for (const { section, before, image, state } of messages.flatMap(({ edits = [] }) => edits)) {
                if (state !== "pending") continue;
                const { markdown } = versions.at(-1);
                assert.ok(markdown.includes(`${section}\n`), section);
                assert.ok(markdown.includes(image ?? before), image ?? before);
            }
});

test("a seeded audit quotes its text word for word, under the headings it names", () => {
    for (const { audit, versions } of SEED_PROJECTS.flatMap(({ documents }) => documents)) {
        if (!audit) continue;
        const { fields, proposals } = audit;
        const { markdown } = versions[0];
        for (const occurrences of Object.values(fields))
            for (const { quote, section } of occurrences) {
                assert.ok(markdown.includes(`## ${section}\n`), section);
                const under = markdown.split(`## ${section}\n`)[1].split("\n## ")[0];
                assert.ok(under.includes(quote), quote);
            }
        for (const { quote } of Object.values(proposals))
            if (quote) assert.ok(markdown.includes(quote), quote);
    }
});

test("the seed fills a workspace that is already in use, once", { skip }, async () => {
    const [{ id: organizationId }] = await db.query(`SELECT "id" FROM "organization" WHERE "slug" = $1`, [
        slug,
    ]);
    await db.query(
        `INSERT INTO "audit_log" ("organizationId", "actorName", "action") VALUES ($1, 'Sara', 'account.signedIn')`,
        [organizationId],
    );
    assert.equal(await seedContent(db, storage, slug), SEED_PROJECTS.length + SEED_SOURCES.length);
    assert.equal(await seedContent(db, storage, slug), 0);

    const audits = await db.query(
        `SELECT "documentId", "name", "status", "proposals", "fields" FROM "document_audit" WHERE "organizationId" = $1`,
        [organizationId],
    );
    assert.deepEqual(
        audits.map(({ name, status }) => [name, status]),
        [["CDC-mobilier-scolaire.pdf", "ready"]],
    );
    const report = auditReport(proposedFacts(audits[0].proposals), audits[0].fields);
    assert.ok(report.counts.error > 0 && report.counts.warning > 0, "the seeded audit shows what it catches");
    const furniture = await findDocument(db, organizationId, audits[0].documentId);
    assert.deepEqual(
        new Set(openIn(furniture.markdown, furniture.issues).map(({ rule }) => rule)),
        new Set(report.findings.map(({ rule }) => rule)),
    );

    const { entries } = await projectPage(db, organizationId);
    assert.deepEqual(
        entries.map(({ name, status }) => [name, status]),
        [
            ["Mobilier des écoles de Bir El Djir", "attention"],
            ["Site inspections on a tablet", "attention"],
            ["Inscriptions en ligne El Nour", "attention"],
            ["Lycée El Nour à Djelfa", "attention"],
        ],
    );
    const away = (await projectPage(db, organizationId, { archived: true })).entries;
    assert.deepEqual(
        away.map(({ name }) => name),
        SEED_PROJECTS.filter(({ archived }) => archived).map(({ name }) => name),
    );
    for (const { documents } of SEED_PROJECTS)
        for (const { title, versions, audit, issues = [] } of documents) {
            const { id } = [...entries, ...away]
                .flatMap((entry) => entry.documents)
                .find((item) => item.title === title);
            const stored = await findDocument(db, organizationId, id);
            assert.equal(stored.versions.length, versions.length);
            assert.equal(stored.versions[0].markdown, stored.markdown);
            if (!audit) assert.equal(openIn(stored.markdown, stored.issues).length, issues.length);
        }

    const log = await db.query(
        `SELECT "action", "createdAt" FROM "audit_log" WHERE "organizationId" = $1 ORDER BY "id"`,
        [organizationId],
    );
    assert.equal(log[0].action, "workspace.created");
    assert.equal(log.at(-1).action, "account.signedIn");
    const dates = log.map(({ createdAt }) => createdAt.getTime());
    assert.deepEqual(
        dates,
        dates.toSorted((a, b) => a - b),
    );

    const [{ due }] = await db.query(
        `SELECT count("reviewDueAt")::int AS "due" FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         WHERE p."organizationId" = $1`,
        [organizationId],
    );
    assert.equal(due, 0);

    const school = entries.find(({ name }) => name.startsWith("Lycée"));
    const { markdown, messages } = await findDocument(
        db,
        organizationId,
        school.documents.find(({ title }) => title.includes("construction")).id,
    );
    const addresses = [...JSON.stringify([markdown, messages]).matchAll(/\/api\/images\/[\w./-]+/g)];
    assert.equal(addresses.length, 5);
    for (const [address] of addresses) {
        assert.equal(readImageAddress(address).organizationId, organizationId);
        assert.ok(files.has(address.replace("/api/", "")), address);
    }

    const sources = await librarySources(db, organizationId);
    assert.equal(sources.length, SEED_SOURCES.length);
    assert.deepEqual(
        sources
            .find(({ title }) => title === "Meeting with the site teams")
            .projects.map(({ name }) => name)
            .sort(),
        ["Lycée El Nour à Djelfa", "Site inspections on a tablet"],
    );
    const [pdf] = [...files].find(([key]) => key.endsWith("Purchasing procedure.pdf"));
    assert.equal(Buffer.from(files.get(pdf)).subarray(0, 4).toString(), "%PDF");

    const sara = SEED_PEOPLE[0];
    const waiting = (project) => waitingQuestions({ db, organizationId }, project.id, sara.email);
    assert.deepEqual(
        (await waiting(school)).map(({ mine }) => mine),
        [true],
    );
    const tablets = entries.find(({ name }) => name.startsWith("Site"));
    assert.deepEqual(
        (await waiting(tablets)).map(({ mine }) => mine),
        [false],
    );
});

test("what was deleted doesn't come back, and what is new is added", { skip }, async () => {
    const [{ id }] = await db.query(`SELECT "id" FROM "organization" WHERE "slug" = $1`, [slug]);
    const gone = "Inscriptions en ligne El Nour";
    await db.query(`DELETE FROM "project" WHERE "organizationId" = $1 AND "name" = $2`, [id, gone]);
    assert.equal(await seedContent(db, storage, slug), 0);
    const added = "Writing rules";
    await db.query(`DELETE FROM "source" WHERE "organizationId" = $1 AND "title" = $2`, [id, added]);
    await db.query(`DELETE FROM "audit_log" WHERE "organizationId" = $1 AND "subject" = $2`, [id, added]);
    assert.equal(await seedContent(db, storage, slug), 1);

    const late = "Inspection app: product requirements";
    await db.query(
        `DELETE FROM "document" WHERE "title" = $2 AND "projectId" IN
        (SELECT "id" FROM "project" WHERE "organizationId" = $1)`,
        [id, late],
    );
    assert.equal(await seedContent(db, storage, slug), 0);
    await db.query(`DELETE FROM "audit_log" WHERE "organizationId" = $1 AND "subject" = $2`, [id, late]);
    assert.equal(await seedContent(db, storage, slug), 1);
    const { entries } = await projectPage(db, id);
    const { documents } = entries.find(({ name }) => name.startsWith("Site"));
    assert.equal(documents.length, 4);
    const stored = await findDocument(db, id, documents.find(({ title }) => title === late).id);
    assert.equal(openIn(stored.markdown, stored.issues).length, 2);
});
