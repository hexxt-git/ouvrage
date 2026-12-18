import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readImageAddress } from "@ouvrage/shared";
import { appRouter, createCallerFactory, createDataSource, findImage } from "../dist/index.js";
import { imageShelf, imagesIn } from "../dist/images.js";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";
const MB = 1024 * 1024;

let db;
const [member, colleague, outsider] = ["m", "c", "o"].map((name) => `test-${name}-${randomUUID()}`);
const [organizationId, otherId] = [randomUUID(), randomUUID()];

/** Files by key, with the links that were made for them. */
function stubStorage(files = new Map()) {
    const links = [];
    return {
        files,
        links,
        uploadUrl: async (key, contentType, seconds) => {
            links.push({ key, contentType, seconds });
            return `https://example.com/put/${key}`;
        },
        downloadUrl: async (key, seconds, as) => {
            links.push({ key, seconds, as });
            return `https://example.com/get/${key}`;
        },
        size: async (key) => files.get(key)?.length ?? null,
        get: async (key) => files.get(key),
    };
}
const session = (id, activeOrganizationId = organizationId) => ({
    user: { id, email: `${id}@example.com`, name: id },
    activeOrganizationId,
});
const caller = (id, storage, organization) =>
    createCallerFactory(appRouter)({ db, session: session(id, organization), storage });

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    await db.runMigrations({ transaction: "each" });
    for (const id of [organizationId, otherId])
        await db.query(`INSERT INTO "organization" ("id", "name", "slug") VALUES ($1, 'O', $1)`, [id]);
    for (const [user, organization] of [
        [member, organizationId],
        [colleague, organizationId],
        [outsider, otherId],
    ]) {
        await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, $1, $2)`, [
            user,
            `${user}@example.com`,
        ]);
        await db.query(`INSERT INTO "member" ("id", "organizationId", "userId") VALUES ($1, $2, $3)`, [
            randomUUID(),
            organization,
            user,
        ]);
    }
});

after(async () => {
    if (skip) return;
    await db.query(`DELETE FROM "organization" WHERE "id" = ANY($1)`, [[organizationId, otherId]]);
    await db.query(`DELETE FROM "user" WHERE "id" = ANY($1)`, [[member, colleague, outsider]]);
    await db.destroy();
});

test("an image opens for every member of its workspace and for nobody else", { skip }, async () => {
    const storage = stubStorage();
    const { address, url: to } = await caller(member, storage).documents.addImage({
        extension: "png",
        size: 10,
    });
    assert.equal(readImageAddress(address).organizationId, organizationId);
    const [{ key, contentType }] = storage.links;
    assert.ok(to.endsWith(key));
    assert.equal(contentType, "image/png");

    const find = (id) => findImage({ db, storage, session: id && session(id) }, address);
    assert.equal(await find(member), null, "nothing was uploaded yet");
    storage.files.set(key, new Uint8Array(10));
    for (const id of [member, colleague]) assert.equal(await find(id), `https://example.com/get/${key}`);
    assert.equal(storage.links.at(-1).as.mime, "image/png");
    assert.equal(await find(outsider), null);
    assert.equal(await find(null), null);

    await db.query(`DELETE FROM "member" WHERE "userId" = $1`, [colleague]);
    assert.equal(await find(colleague), null, "nor for whoever left");
});

test("only images of a reasonable size have an address, and only theirs is answered", { skip }, async () => {
    const storage = stubStorage();
    const api = caller(member, storage);
    for (const input of [
        { extension: "svg", size: 10 },
        { extension: "html", size: 10 },
        { extension: "png", size: 11 * MB },
        { extension: "png", size: 0 },
    ])
        await assert.rejects(api.documents.addImage(input), { code: "BAD_REQUEST" });

    const { address } = await api.documents.addImage({ extension: "jpg", size: 10 });
    storage.files.set(storage.links[0].key, { length: 11 * MB });
    const find = (at) => findImage({ db, storage, session: session(member) }, at);
    assert.equal(await find(address), null, "more was uploaded than said");
    for (const odd of [
        `/api/images/${organizationId}/../users/x.png`,
        `/api/images/${organizationId}/${randomUUID()}.svg`,
        `/api/images/${organizationId}/export.png`,
        "/api/images/",
    ])
        assert.equal(await find(odd), null, odd);
});

test("the agent keeps and opens images of its own workspace only", async () => {
    const files = new Map();
    const storage = { ...stubStorage(files), put: async (key, bytes) => void files.set(key, bytes) };
    const address = await imageShelf(storage, "a").keep(new Uint8Array([7]), "jpg");
    assert.equal(readImageAddress(address).organizationId, "a");
    assert.deepEqual(await imageShelf(storage, "a").open(address), {
        bytes: new Uint8Array([7]),
        mime: "image/jpeg",
    });
    assert.equal(await imageShelf(storage, "b").open(address), null);
    assert.equal(await imageShelf(storage, "a").open(address.replace(/.{5}\.jpg/, "00000.jpg")), null);
});

test("an exported text takes its workspace's images along, within a limit", async () => {
    const address = (organization) => `/api/images/${organization}/${randomUUID()}.png`;
    const [own, foreign, missing, broken] = [address("a"), address("b"), address("a"), address("a")];
    const large = Array.from({ length: 6 }, () => address("a"));
    const keyOf = (at) => at.replace("/api/", "");
    const files = new Map([own, foreign, broken].map((at) => [keyOf(at), new Uint8Array(3)]));
    for (const at of large) files.set(keyOf(at), { length: 9 * MB });
    const storage = {
        ...stubStorage(files),
        get: async (key) => {
            if (key === keyOf(broken)) throw new Error("down");
            return files.get(key);
        },
    };
    const text = [own, foreign, missing, broken, own, ...large].map((at) => `![x](${at})`).join("\n\n");
    const found = await imagesIn(storage, "a", text);
    assert.deepEqual([...found.keys()], [own, ...large.slice(0, 4)]);
});
