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
const removed = [];
const storage = {
    size: async (key) => files.get(key)?.length ?? null,
    get: async (key) => files.get(key),
    remove: async (key) => void removed.push(key),
};

const at = (value, quote, section = "Article 1", lot = null) => ({ value, quote, section, lot });

/** What the model reads in the file: a consultation above the threshold, with no penalties. */
const read = () => ({
    facts: {
        buyer: { value: "administration", quote: "Université d'Oran" },
        nature: { value: "supplies", quote: null },
        amount: { value: 20_000_000, quote: "20 000 000 DA" },
        procedure: { value: "consultation", quote: "consultation" },
    },
    fields: {
        subject: [at("Acquisition de 40 ordinateurs", "Acquisition de 40 ordinateurs")],
        executionPeriod: [at(90, "90 jours", "Article 5"), at(120, "4 mois", "Article 12")],
    },
});

let audit;
let configured;
const calls = [];
const agent = {
    configured: () => configured,
    importFile: async ({ name, bytes, locale }) => {
        calls.push(["importFile", name, locale]);
        return {
            title: "CDC ordinateurs",
            kind: "cdc",
            markdown: `# CDC\n\n${Buffer.from(bytes)}`,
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
    calls.length = 0;
    removed.length = 0;
    if (skip) return;
    await db.query(`DELETE FROM "document_audit" WHERE "organizationId" = ANY($1)`, [
        [organizationId, otherId],
    ]);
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
function uploaded(userId, name = "CDC.pdf", text = "Le délai est de 90 jours.") {
    const key = `users/${userId}/${randomUUID()}/${name}`;
    files.set(key, Buffer.from(text));
    return { key, name };
}

async function settled(api, id) {
    for (let tries = 0; tries < 200; tries++) {
        const found = await api.audits.get({ id });
        if (found.status !== "reading") return found;
        await wait(20);
    }
    throw new Error("still reading");
}

const logged = async (action) =>
    (
        await db.query(`SELECT "subject" FROM "audit_log" WHERE "organizationId" = $1 AND "action" = $2`, [
            organizationId,
            action,
        ])
    ).map(({ subject }) => subject);

test(
    "a file is read in the background, and its report is worked out from what was read",
    { skip },
    async () => {
        const api = caller(amina);
        const events = [];
        // Other files publish in the same database.
        const listen = (envelope) =>
            envelope.event.type === "audits.changed" &&
            envelope.event.organizationId === organizationId &&
            events.push(envelope);
        liveBus.on("envelope", listen);
        try {
            const { id } = await api.audits.create({ file: uploaded(amina), locale: "fr" });
            const audit = await settled(api, id);
            assert.equal(audit.status, "ready");
            assert.equal(audit.title, "CDC ordinateurs");
            assert.equal(audit.confirmed, false);
            assert.deepEqual(
                calls.map(([what]) => what),
                ["importFile", "audit"],
            );
            assert.match(calls[1][1], /Le délai est de 90 jours/);
            // The proposed facts stand until people confirm them.
            assert.equal(audit.facts.procedure, "consultation");
            const rules = audit.report.findings.map(({ rule }) => rule);
            assert.ok(rules.includes("LEG-022"), "a consultation above the threshold");
            assert.ok(rules.includes("LEG-007"), "no penalties");
            assert.ok(rules.includes("REQ-006"), "two execution periods");
            assert.equal(audit.report.findings[0].severity, "error");
            assert.ok(audit.report.toConfirm.some(({ rule }) => rule === "DAT-001"));
            assert.ok(audit.canRemove);
            assert.deepEqual(await logged("audit.created"), ["CDC.pdf"]);
            // Told when it was added and again when it was read.
            for (let tries = 0; events.length < 2 && tries < 100; tries++) await wait(20);
        } finally {
            liveBus.off("envelope", listen);
        }
        assert.ok(events.length >= 2);
        assert.ok(events.every(({ userIds }) => userIds.includes(amina) && userIds.includes(yanis)));
    },
);

test("confirming the facts changes the report at once, without reading again", { skip }, async () => {
    const api = caller(yanis);
    const { id } = await api.audits.create({ file: uploaded(yanis), locale: "en" });
    await settled(api, id);
    calls.length = 0;
    await api.audits.confirm({
        id,
        facts: {
            buyer: "administration",
            nature: "supplies",
            amount: 8_000_000,
            procedure: "consultation",
            personalData: true,
        },
    });
    const audit = await api.audits.get({ id });
    assert.equal(audit.confirmed, true);
    assert.equal(audit.facts.amount, 8_000_000);
    const rules = audit.report.findings.map(({ rule }) => rule);
    assert.ok(!rules.includes("LEG-022"), "below the threshold now");
    assert.ok(rules.includes("DAT-001"), "personal data without a clause");
    assert.deepEqual(calls, []);
    assert.deepEqual(await logged("audit.confirmed"), ["CDC ordinateurs"]);
    const [listed] = (await api.audits.list({})).audits;
    assert.equal(listed.confirmed, true);
    assert.deepEqual(listed.counts, audit.report.counts);
});

test(
    "a file the agent can't read leaves a failed audit, and facts can't be confirmed on it",
    { skip },
    async () => {
        audit = async () => {
            throw new Error("the model recorded nothing");
        };
        const api = caller(amina);
        const { id } = await api.audits.create({ file: uploaded(amina), locale: "fr" });
        const failed = await settled(api, id);
        assert.equal(failed.status, "failed");
        assert.equal(failed.report, null);
        await assert.rejects(api.audits.confirm({ id, facts: {} }), { code: "PRECONDITION_FAILED" });
    },
);

test(
    "refused: a file someone else uploaded, a demo workspace, an agent that is off, a wrong fact",
    { skip },
    async () => {
        const api = caller(amina);
        await assert.rejects(api.audits.create({ file: uploaded(yanis), locale: "fr" }), {
            code: "NOT_FOUND",
        });
        await assert.rejects(api.audits.create({ file: uploaded(amina, "virus.exe"), locale: "fr" }), {
            code: "BAD_REQUEST",
        });
        configured = false;
        await assert.rejects(api.audits.create({ file: uploaded(amina), locale: "fr" }), {
            code: "PRECONDITION_FAILED",
        });
        configured = true;
        await setDemo(db, organizationId);
        await assert.rejects(api.audits.create({ file: uploaded(amina), locale: "fr" }), {
            code: "PRECONDITION_FAILED",
        });
        await setDemo(db, organizationId, false);
        const { id } = await api.audits.create({ file: uploaded(amina), locale: "fr" });
        await settled(api, id);
        await assert.rejects(api.audits.confirm({ id, facts: { procedure: "auction" } }), {
            code: "BAD_REQUEST",
        });
        assert.equal((await api.audits.list({})).audits.length, 1);
    },
);

test(
    "another workspace never sees an audit; only its uploader or an admin removes it",
    { skip },
    async () => {
        const { id } = await caller(amina).audits.create({ file: uploaded(amina), locale: "fr" });
        await settled(caller(amina), id);
        await assert.rejects(caller(outsider, otherId).audits.get({ id }), { code: "NOT_FOUND" });
        assert.deepEqual((await caller(outsider, otherId).audits.list({})).audits, []);
        const yanisSees = await caller(yanis).audits.get({ id });
        assert.equal(yanisSees.canRemove, false);
        await assert.rejects(caller(yanis).audits.remove({ id }), { code: "FORBIDDEN" });

        const own = await caller(yanis).audits.create({ file: uploaded(yanis), locale: "fr" });
        await settled(caller(yanis), own.id);
        await caller(yanis).audits.remove({ id: own.id });
        await caller(amina).audits.remove({ id });
        assert.deepEqual((await caller(amina).audits.list({})).audits, []);
        assert.equal(removed.length, 2);
        assert.equal((await logged("audit.removed")).length, 2);
    },
);

test("the list pages by a cursor, the newest first", { skip }, async () => {
    const ids = [];
    for (let made = 0; made < 32; made++) {
        const [{ id }] = await db.query(
            `INSERT INTO "document_audit" ("organizationId", "createdById", "name", "key", "mime", "size", "status", "createdAt")
             VALUES ($1, $2, $3, 'k', 'application/pdf', 1, 'failed', now() - $4 * interval '1 minute') RETURNING "id"`,
            [organizationId, amina, `f${made}.pdf`, made],
        );
        ids.push(id);
    }
    const api = caller(amina);
    const first = await api.audits.list({});
    assert.equal(first.audits.length, 30);
    assert.equal(first.audits[0].name, "f0.pdf");
    const second = await api.audits.list({ cursor: first.next });
    assert.deepEqual(
        second.audits.map(({ name }) => name),
        ["f30.pdf", "f31.pdf"],
    );
    assert.equal(second.next, null);
});
