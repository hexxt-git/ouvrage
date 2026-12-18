import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { websiteOf } from "@ouvrage/shared";
import { appRouter, createCallerFactory, createDataSource } from "../dist/index.js";
import { isPublicAddress, pageOf, website } from "../dist/providers/website.js";
import { nameOf } from "../dist/routers/research.js";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db;
const [founder, other] = ["f", "o"].map((name) => `test-${name}-${randomUUID()}`);
const organizations = [];
const SITE = "https://atlas-etudes.example/";
const FOUND = {
    name: "Atlas Études",
    industries: ["construction"],
    facts: { based: "Oran" },
    markdown: "Designs roads.\n\n## Places\n\n- Oran",
};

const page = (address, title = "Atlas Études - Accueil") => ({
    url: address,
    title,
    siteName: "",
    description: "",
    text: "We design roads.",
    links: [{ url: `${SITE}about`, label: "About" }],
    icons: [`${SITE}favicon.ico`],
});
let pages;
let research;

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    await db.runMigrations({ transaction: "each" });
    for (const id of [founder, other])
        await db.query(`INSERT INTO "user" ("id", "name", "email") VALUES ($1, 'T', $2)`, [
            id,
            `${id}@example.com`,
        ]);
});

beforeEach(() => {
    pages = { [SITE]: page(SITE), [`${SITE}about`]: page(`${SITE}about`, "About us") };
    research = async ({ open }, { onUsage }) => {
        await open(`${SITE}about`);
        onUsage({ model: "m", inputTokens: 1, outputTokens: 1, costUsd: 0.001 });
        return FOUND;
    };
});

after(async () => {
    if (skip) return;
    await db.query(`DELETE FROM "agent_run" WHERE "organizationId" IS NULL`);
    await db.query(`DELETE FROM "organization" WHERE "id" = ANY($1)`, [organizations]);
    await db.query(`DELETE FROM "user" WHERE "id" = ANY($1)`, [[founder, other]]);
    await db.destroy();
});

const caller = (id, activeOrganizationId = null) =>
    createCallerFactory(appRouter)({
        db,
        session: { user: { id, email: `${id}@example.com`, name: "T" }, activeOrganizationId },
        website: {
            open: async (address) => pages[address] ?? null,
            icon: async () => "data:image/png;base64,AA==",
        },
        agent: { configured: () => true, research: (...args) => research(...args) },
    });

async function settled(api, address = SITE) {
    for (let tries = 0; tries < 100; tries++) {
        const result = await api.research.result({ website: address });
        if (result?.status !== "reading") return result;
        await wait(20);
    }
    throw new Error("still reading");
}

test("what people type is understood as an address, or refused", () => {
    assert.equal(websiteOf(" Sonelgaz.dz "), "https://sonelgaz.dz/");
    assert.equal(websiteOf("http://www.a-b.com.dz/fr?x=1"), "http://www.a-b.com.dz/fr?x=1");
    for (const wrong of [
        "",
        "sonelgaz",
        "a b.dz",
        "ftp://a.dz",
        "127.0.0.1",
        "https://a.dz:8080/",
        "https://u@a.dz",
        "localhost",
    ])
        assert.equal(websiteOf(wrong), null, wrong);
});

test("the server's own network is out of reach, by name, address or redirect", async () => {
    for (const inside of [
        "127.0.0.1",
        "10.1.2.3",
        "172.20.0.1",
        "192.168.1.1",
        "169.254.169.254",
        "100.64.0.1",
        "0.0.0.0",
        "::1",
        "fd00::1",
        "fe80::1",
        "::ffff:127.0.0.1",
        "2002:7f00:1::",
        "64:ff9b::7f00:1",
        "224.0.0.1",
    ])
        assert.equal(isPublicAddress(inside), false, inside);
    for (const outside of ["8.8.8.8", "193.194.64.1", "2606:4700::1111"])
        assert.equal(isPublicAddress(outside), true, outside);

    let asked = 0;
    const server = createServer(
        (_, response) => (asked++, response.setHeader("content-type", "text/html").end("<p>secret</p>")),
    );
    await new Promise((resolve) =>
        server.listen(80, "127.0.0.1", resolve).on("error", () => server.listen(0, "127.0.0.1", resolve)),
    );
    for (const address of [
        "http://localhost/",
        "http://127.0.0.1/",
        "http://2130706433/",
        "http://[::1]/",
        `http://localhost:${server.address().port}/`,
        "file:///etc/passwd",
    ])
        assert.equal(await website.open(address), null, address);
    server.close();
    assert.equal(asked, 0);
});

test("a page gives its text, its site's links and its icons", () => {
    const got = pageOf(
        `<html><head><title> Atlas |  Études </title><meta name="description" content="Roads">
         <link rel="shortcut icon" href="/i.png"><script>var a = "<p>no</p>"</script></head>
         <body><nav><a href="/about#team">About us</a><a href="https://elsewhere.example/">Out</a><a href="/x.pdf">File</a>
         <a href="javascript:alert(1)">Js</a></nav>
         <h1>Who we are</h1><p>We <b>design</b> roads.</p><ul><li>Oran</li><li>Alger</li></ul><style>p{}</style></body></html>`,
        "https://www.atlas.example/fr/",
    );
    assert.equal(got.title, "Atlas | Études");
    assert.equal(got.description, "Roads");
    assert.match(got.text, /# Who we are\n\nWe design roads\.\n\n- Oran\n- Alger/);
    assert.doesNotMatch(got.text, /no|p\{/);
    assert.deepEqual(got.links, [{ url: "https://www.atlas.example/about", label: "About us" }]);
    assert.deepEqual(got.icons, ["https://www.atlas.example/i.png", "https://www.atlas.example/favicon.ico"]);
});

test("the name is the part of the title that looks like the address", () => {
    const of = (title, address = SITE) => nameOf({ ...page(address), title });
    assert.equal(of("Accueil - Atlas Études"), "Atlas Études");
    assert.equal(of("Bienvenue", "https://www.cosider.dz/"), "Cosider");
    assert.equal(nameOf({ ...page(SITE), siteName: "Atlas" }), "Atlas");
});

test("a website is shown at once, read in the background, and its pages told", { skip }, async () => {
    const api = caller(founder);
    const card = await api.research.look({ website: SITE });
    assert.deepEqual(
        [card.name, card.title, card.icon.slice(0, 10)],
        ["Atlas Études", "Atlas Études - Accueil", "data:image"],
    );
    await assert.rejects(api.research.look({ website: "https://gone.example/" }), { code: "NOT_FOUND" });

    await api.research.start({ website: SITE, locale: "fr" });
    const result = await settled(api);
    assert.deepEqual(result, {
        status: "ready",
        pages: ["Atlas Études - Accueil", "About us"],
        company: FOUND,
    });
    assert.equal(await caller(other).research.result({ website: SITE }), null);
    const [{ count }] = await db.query(
        `SELECT count(*)::int FROM "agent_run" WHERE "organizationId" IS NULL AND "purpose" = 'research'`,
    );
    assert.ok(count >= 1);
});

test(
    "a site that can't be read says so and can be tried again; only the latest counts",
    { skip },
    async () => {
        const api = caller(founder);
        await api.research.start({ website: "https://gone.example/", locale: "fr" });
        assert.equal((await settled(api, "https://gone.example/")).status, "failed");

        let release;
        research = () => new Promise((resolve) => (release = () => resolve({ ...FOUND, name: "Late" })));
        await api.research.start({ website: SITE, locale: "fr" });
        while (!release) await wait(10);
        const second = "https://second.example/";
        pages[second] = page(second);
        const late = release;
        research = async () => FOUND;
        await api.research.start({ website: second, locale: "fr" });
        late();
        assert.equal((await settled(api, second)).company.name, "Atlas Études");
        assert.equal(await api.research.result({ website: SITE }), null);
    },
);

test("the workspace starts with what is known of the company in its knowledge base", { skip }, async () => {
    const about = { title: "About Atlas Études", markdown: FOUND.markdown };
    const { id } = await caller(founder).organizations.create({
        name: "Atlas Études",
        jobTitle: "Buyer",
        profile: {
            industries: ["construction"],
            goal: "speed",
            source: null,
            standards: "custom",
            preset: null,
        },
        about,
    });
    organizations.push(id);
    const api = caller(founder, id);
    const { entries } = await api.knowledge.sources({});
    assert.deepEqual(
        entries.map(({ title, file, canChange }) => [title, file, canChange]),
        [[about.title, null, true]],
    );
    assert.equal((await api.knowledge.source({ id: entries[0].id })).markdown, about.markdown);
    const actions = (await api.logs.list({})).entries.map(({ action }) => action);
    assert.deepEqual(actions.toSorted(), ["knowledge.added", "workspace.created"]);
    assert.equal(await api.research.result({ website: "https://second.example/" }), null);
});
