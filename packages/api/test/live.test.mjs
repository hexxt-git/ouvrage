import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import {
    appRouter,
    createCallerFactory,
    createDataSource,
    liveBus,
    publish,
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
        agent: { configured: () => true },
    });

const event = { type: "test.ping", id: randomUUID() };

test("a published event reaches its user's stream through Postgres", { skip }, async () => {
    const controller = new AbortController();
    const stream = await caller(userId).live.events(undefined, { signal: controller.signal });
    const next = stream[Symbol.asyncIterator]().next();

    await db.transaction((tx) => publish(tx, { userIds: [userId], event }));
    const { value } = await Promise.race([
        next,
        new Promise((_, reject) =>
            setTimeout(() => reject(new Error("no live event within 3 s")), 3000).unref(),
        ),
    ]);
    controller.abort();

    assert.deepEqual(value, event);
});

test("a user never sees another user's events", { skip }, async () => {
    const received = [];
    const controller = new AbortController();
    const stream = await caller(otherId).live.events(undefined, { signal: controller.signal });
    void (async () => {
        for await (const value of stream) received.push(value);
    })().catch(() => {});

    const arrived = once(liveBus, "envelope");
    await db.transaction((tx) => publish(tx, { userIds: [userId], event }));
    await arrived;
    await new Promise((resolve) => setTimeout(resolve, 50));
    controller.abort();

    assert.deepEqual(received, []);
});

test("a rolled back transaction announces nothing", { skip }, async () => {
    const received = [];
    // Other files publish in the same database.
    const onEnvelope = (envelope) => envelope.userIds.includes(userId) && received.push(envelope);
    liveBus.on("envelope", onEnvelope);
    await db
        .transaction(async (tx) => {
            await publish(tx, { userIds: [userId], event });
            throw new Error("rollback");
        })
        .catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 300));
    liveBus.off("envelope", onEnvelope);

    assert.deepEqual(received, []);
});

test("the entities match the migrations", { skip }, async () => {
    const sql = await db.driver.createSchemaBuilder().log();
    assert.deepEqual(
        sql.upQueries.map((query) => query.query),
        [],
    );
});
