import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import {
    appRouter,
    createCallerFactory,
    createDataSource,
    liveBus,
    startLiveListener,
} from "../dist/index.js";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db;
let listener;
const userId = `test-${randomUUID()}`;
const otherId = `test-${randomUUID()}`;

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    await db.runMigrations({ transaction: "each" });
    for (const id of [userId, otherId]) {
        await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, 'T', $2)`, [
            id,
            `${id}@example.com`,
        ]);
    }
    listener = startLiveListener(url);
    await new Promise((resolve) => setTimeout(resolve, 300));
});

after(async () => {
    if (skip) return;
    await db.query(`DELETE FROM "user" WHERE "id" = ANY($1)`, [[userId, otherId]]);
    await listener.stop();
    await db.destroy();
});

const caller = (id) =>
    createCallerFactory(appRouter)({
        db,
        session: { user: { id, email: `${id}@example.com`, name: "T" } },
        storage: {},
        draft: async () => [],
    });

test("creating a document announces it through Postgres to its owner's stream", { skip }, async () => {
    const controller = new AbortController();
    const stream = await caller(userId).live.events(undefined, { signal: controller.signal });
    const next = stream[Symbol.asyncIterator]().next();

    const created = await caller(userId).documents.create({ title: "Live PRD", kind: "prd" });
    const { value } = await Promise.race([
        next,
        new Promise((_, reject) => setTimeout(() => reject(new Error("no live event within 3 s")), 3000)),
    ]);
    controller.abort();

    assert.deepEqual(value, { type: "document.created", id: created.id });
    assert.deepEqual(
        (await caller(userId).documents.list()).map((row) => row.title),
        ["Live PRD"],
    );
});

test("a user never sees another user's documents or events", { skip }, async () => {
    const received = [];
    const onEnvelope = (envelope) => envelope.userIds.includes(otherId) && received.push(envelope);
    liveBus.on("envelope", onEnvelope);
    const created = await caller(userId).documents.create({ title: "Private", kind: "brd" });
    await once(liveBus, "envelope");
    liveBus.off("envelope", onEnvelope);

    assert.deepEqual(received, []);
    assert.deepEqual(await caller(otherId).documents.list(), []);
    await assert.rejects(caller(otherId).documents.remove({ id: created.id }), { code: "NOT_FOUND" });
});

test("the entities match the migrations", { skip }, async () => {
    const sql = await db.driver.createSchemaBuilder().log();
    assert.deepEqual(
        sql.upQueries.map((query) => query.query),
        [],
    );
});
