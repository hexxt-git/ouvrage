import { test } from "node:test";
import assert from "node:assert/strict";
import { appRouter, createCallerFactory } from "../dist/index.js";

/** Any database access fails the test: these paths must be decided before reaching it. */
const noDb = new Proxy(
    {},
    {
        get() {
            throw new Error("the database was reached");
        },
    },
);

const storage = {
    uploadUrl: async (key) => `http://storage.test/${key}?signed`,
    downloadUrl: async (key) => `http://storage.test/${key}?signed`,
    exists: async () => true,
};

const caller = (session) =>
    createCallerFactory(appRouter)({ db: noDb, session, storage, draft: async () => [] });

const user = { id: "u1", email: "a@example.com", name: "A" };

test("signed-out callers are refused", async () => {
    await assert.rejects(caller(null).documents.list(), { code: "UNAUTHORIZED" });
    await assert.rejects(caller(null).me(), { code: "UNAUTHORIZED" });
});

test("health and the agent's status answer signed out", async () => {
    assert.deepEqual(await caller(null).health(), { ok: true });
    assert.equal(typeof (await caller(null).agent.status()).configured, "boolean");
});

test("a document needs a title and a known kind", async () => {
    await assert.rejects(caller({ user }).documents.create({ title: " ", kind: "prd" }), {
        code: "BAD_REQUEST",
    });
    await assert.rejects(caller({ user }).documents.create({ title: "x", kind: "memo" }), {
        code: "BAD_REQUEST",
    });
});

test("an upload key is under the caller's own prefix", async () => {
    const { key, url } = await caller({ user }).files.createUpload({
        name: "spec v1.pdf",
        contentType: "application/pdf",
        size: 1000,
    });
    assert.match(key, /^users\/u1\/[0-9a-f-]{36}\/spec_v1\.pdf$/);
    assert.equal(url, `http://storage.test/${key}?signed`);
});

test("another user's file is not found, and neither is a path that climbs", async () => {
    await assert.rejects(caller({ user }).files.downloadUrl({ key: "users/u2/x/a.pdf" }), {
        code: "NOT_FOUND",
    });
    await assert.rejects(caller({ user }).files.downloadUrl({ key: "users/u1/../u2/a.pdf" }), {
        code: "NOT_FOUND",
    });
});
