import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import {
    appRouter,
    createCallerFactory,
    createDataSource,
    liveBus,
    startLiveListener,
} from "../dist/index.js";
import { setDemo } from "./demo.mjs";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db;
let listener;
const [amina, yanis, outsider] = ["a", "y", "o"].map((name) => `test-audit-${name}-${randomUUID()}`);
const [organizationId, otherId] = [randomUUID(), randomUUID()];

const files = new Map();
const storage = {
    size: async (key) => files.get(key)?.length ?? null,
    get: async (key) => files.get(key),
};

const TEXT = `## Article 1

Acquisition de 40 ordinateurs.

## Article 4

Par consultation, pour 20 000 000 DA.

## Article 5

Le délai est de 90 jours.

## Article 12

La livraison se fait en 4 mois.
`;

const at = (value, quote, section = "Article 1", lot = null) => ({ value, quote, section, lot });

/** What the model reads in the file: a consultation above the threshold, with no penalties. */
const read = () => ({
    facts: {
        buyer: { value: "administration", quote: "Université d'Oran" },
        nature: { value: "supplies", quote: null },
        amount: { value: 20_000_000, quote: "20 000 000 DA" },
        procedure: { value: "consultation", quote: "Par consultation" },
    },
    fields: {
        subject: [at("Acquisition de 40 ordinateurs", "Acquisition de 40 ordinateurs")],
        executionPeriod: [
            at(90, "Le délai est de 90 jours.", "Article 5"),
            at(120, "en 4 mois", "Article 12"),
        ],
    },
});

let audit;
let configured;
let kind;
const calls = [];
const agent = {
    configured: () => configured,
    importFile: async ({ name, bytes, locale }) => {
        calls.push(["importFile", name, locale]);
        return {
            title: "CDC ordinateurs",
            kind,
            markdown: `# CDC ordinateurs\n\n${Buffer.from(bytes)}`,
            incomplete: null,
        };
    },
    audit: (...args) => {
        calls.push(["audit", args[0].markdown]);
        return audit(...args);
    },
};

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    for (const id of [organizationId, otherId])
        await db.query(`INSERT INTO "organization" ("id", "name", "slug") VALUES ($1, 'O', $1)`, [id]);
    for (const [user, organization, role] of [
        [amina, organizationId, "admin"],
        [yanis, organizationId, "member"],
        [outsider, otherId, "admin"],
    ]) {
        await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, $1, $2)`, [
            user,
            `${user}@example.com`,
        ]);
        await db.query(
            `INSERT INTO "member" ("id", "organizationId", "userId", "role") VALUES ($1, $2, $3, $4)`,
            [randomUUID(), organization, user, role],
        );
    }
    listener = startLiveListener(url);
    await wait(300);
});

beforeEach(async () => {
    audit = async () => read();
    configured = true;
    kind = "cdc";
    calls.length = 0;
    if (skip) return;
    await setDemo(db, organizationId, false);
});

after(async () => {
    if (skip) return;
    await db.query(`DELETE FROM "organization" WHERE "id" = ANY($1)`, [[organizationId, otherId]]);
    await db.query(`DELETE FROM "user" WHERE "id" = ANY($1)`, [[amina, yanis, outsider]]);
    await listener.stop();
    await db.destroy();
});

const caller = (id, activeOrganizationId = organizationId) =>
    createCallerFactory(appRouter)({
        db,
        session: { user: { id, email: `${id}@example.com`, name: id }, activeOrganizationId },
        storage,
        agent,
    });

/** A file as the browser leaves it in storage before the audit is asked for. */
function uploaded(userId, name = "CDC.pdf", text = TEXT) {
    const key = `users/${userId}/${randomUUID()}/${name}`;
    files.set(key, Buffer.from(text));
    return { key, name };
}

async function settled(api, documentId) {
    for (let tries = 0; tries < 200; tries++) {
        const found = await api.audits.get({ documentId });
        if (found.status !== "reading") return found;
        await wait(20);
    }
    throw new Error("still reading");
}

/** Brings a file into a new project, as the wizard does, and waits for its audit. */
async function brought(userId, text) {
    const api = caller(userId);
    const { id: projectId } = await api.projects.create({ name: "Ordinateurs", client: "" });
    const { id } = await api.interviews.importFile({
        projectId,
        file: uploaded(userId, "CDC.pdf", text),
        locale: "fr",
    });
    return { api, id, projectId, audit: await settled(api, id) };
}

const rulesOf = (issues) => issues.filter(({ rule }) => rule).map(({ rule }) => rule);
const logged = async (action) =>
    (
        await db.query(`SELECT "subject" FROM "audit_log" WHERE "organizationId" = $1 AND "action" = $2`, [
            organizationId,
            action,
        ])
    ).map(({ subject }) => subject);

test(
    "a file brought in is audited, and what the rules find are issues of the document",
    { skip },
    async () => {
        const events = [];
        const listen = ({ event, userIds }) =>
            event.type === "document.changed" && events.push({ event, userIds });
        liveBus.on("envelope", listen);
        const { api, id, audit: found } = await brought(amina);
        for (let tries = 0; !events.length && tries < 100; tries++) await wait(20);
        liveBus.off("envelope", listen);
        assert.ok(events.some(({ event, userIds }) => event.documentId === id && userIds.includes(yanis)));

        assert.equal(found.status, "ready");
        assert.equal(found.document.title, "CDC ordinateurs");
        const broken = found.report.findings.map(({ rule }) => rule);
        for (const rule of ["LEG-022", "LEG-007", "REQ-006"]) assert.ok(broken.includes(rule), rule);
        // Each finding is settled through an issue, and the editor shows the same ones.
        assert.deepEqual(new Set(rulesOf(found.issues)), new Set(broken));
        const { issues, audited } = await api.documents.get({ id });
        assert.equal(audited, true);
        assert.deepEqual(rulesOf(issues), rulesOf(found.issues));

        const issueOf = (rule) => issues.find((issue) => issue.rule === rule);
        const { category, quote, section } = issueOf("REQ-006");
        assert.deepEqual(
            [category, quote, section],
            ["contradiction", "Le délai est de 90 jours.", "Article 5"],
        );
        assert.deepEqual([issueOf("LEG-007").category, issueOf("LEG-007").quote], ["missing", null]);
        assert.equal(issueOf("LEG-007").section, "CDC ordinateurs");
        assert.deepEqual(
            [issueOf("LEG-022").category, issueOf("LEG-022").section],
            ["compliance", "Article 4"],
        );
    },
);

test(
    "confirming facts changes the issues they decide, and leaves what was settled alone",
    { skip },
    async () => {
        const { api, id, audit: found } = await brought(yanis);
        const penalties = found.issues.find(({ rule }) => rule === "LEG-007");
        await db.query(`DELETE FROM "document_issue" WHERE "id" = $1`, [penalties.id]);
        calls.length = 0;
        await api.audits.confirm({
            documentId: id,
            facts: { ...found.facts, amount: 8_000_000, personalData: true },
        });
        const after = await api.audits.get({ documentId: id });
        assert.equal(after.confirmed, true);
        const rules = rulesOf(after.issues);
        assert.ok(!rules.includes("LEG-022"), "below the threshold now");
        assert.ok(rules.includes("DAT-001"), "personal data without a clause");
        assert.ok(!rules.includes("LEG-007"), "it was settled");
        assert.ok(rules.includes("REQ-006"));
        assert.deepEqual(calls, []);
        assert.ok((await logged("audit.confirmed")).includes("CDC ordinateurs"));
    },
);

test(
    "auditing again reads the text as it stands, and keeps what was dismissed and the facts",
    { skip },
    async () => {
        const { api, id, audit: found } = await brought(amina);
        await api.audits.confirm({ documentId: id, facts: { ...found.facts, amount: 8_000_000 } });
        const dismissed = found.issues.find(({ rule }) => rule === "LEG-007");
        await api.documents.dismissIssue({ id, issueId: dismissed.id, dismissed: true });
        const { markdown, revision } = await api.documents.get({ id });
        await api.documents.save({ id, revision, markdown: markdown.replace("en 4 mois", "en 90 jours") });
        audit = async () => {
            const { facts, fields } = read();
            return { facts, fields: { ...fields, executionPeriod: fields.executionPeriod.slice(0, 1) } };
        };
        await api.audits.again({ documentId: id, locale: "fr" });
        const after = await settled(api, id);
        assert.match(calls.at(-1)[1], /en 90 jours/);
        assert.equal(after.facts.amount, 8_000_000);
        assert.ok(!rulesOf(after.issues).includes("REQ-006"));
        assert.ok(!rulesOf(after.issues).includes("LEG-007"));
        const stored = await db.query(
            `SELECT "dismissed" FROM "document_issue" WHERE "documentId" = $1 AND "rule" = 'LEG-007'`,
            [id],
        );
        assert.deepEqual(stored, [{ dismissed: true }]);
    },
);

test("a failed audit leaves the document, and can be asked again", { skip }, async () => {
    audit = async () => {
        throw new Error("the model recorded nothing");
    };
    const { api, id, audit: failed } = await brought(amina);
    assert.deepEqual([failed.status, failed.report], ["failed", null]);
    await assert.rejects(api.audits.confirm({ documentId: id, facts: {} }), { code: "PRECONDITION_FAILED" });
    audit = async () => read();
    await api.audits.again({ documentId: id, locale: "fr" });
    assert.equal((await settled(api, id)).status, "ready");
});

test("a kind the rules aren't about is only reviewed; others never see an audit", { skip }, async () => {
    kind = "prd";
    const { id, audit: found } = await brought(amina);
    assert.deepEqual([found.status, found.report], [null, null]);
    assert.ok(!calls.some(([what]) => what === "audit"));
    await assert.rejects(caller(amina).audits.confirm({ documentId: id, facts: {} }), { code: "NOT_FOUND" });
    await assert.rejects(caller(outsider, otherId).audits.get({ documentId: id }), { code: "NOT_FOUND" });
});

test(
    "an approved document keeps its audit as it is, and deleting it takes the audit along",
    { skip },
    async () => {
        const { api, id } = await brought(amina);
        await api.documents.setStatus({ id, status: "approved" });
        await assert.rejects(api.audits.confirm({ documentId: id, facts: {} }), {
            code: "PRECONDITION_FAILED",
        });
        await assert.rejects(api.audits.again({ documentId: id, locale: "fr" }), {
            code: "PRECONDITION_FAILED",
        });
        await api.documents.setStatus({ id, status: "draft" });
        await api.documents.remove({ id });
        assert.deepEqual(await db.query(`SELECT 1 FROM "document_audit" WHERE "documentId" = $1`, [id]), []);
    },
);
