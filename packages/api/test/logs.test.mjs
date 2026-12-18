import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";

// createAuth reads the dev code once, when it is called.
process.env.AUTH_DEV_CODE = "666666";
const { appRouter, createAuth, createCallerFactory, createDataSource } = await import("../dist/index.js");

const run = randomUUID().slice(0, 8);
const address = (name) => `${name}-${run}@example.com`;
const origin = "http://localhost:5190";
const password = "Correct horse 1!";
const userAgent =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const profile = {
    industries: ["software"],
    teamSize: "1-10",
    goal: "speed",
    source: null,
    standards: "custom",
    preset: null,
};

let db;
let auth;
const organizations = [];

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    await db.runMigrations({ transaction: "each" });
    auth = createAuth(db, { email: { send: async () => {} } });
});

after(async () => {
    if (skip) return;
    await db.query(`DELETE FROM "organization" WHERE "id" = ANY($1)`, [organizations]);
    await db.query(`DELETE FROM "user" WHERE "email" LIKE $1`, [`%-${run}@example.com`]);
    await db.query(`DELETE FROM "verification" WHERE "identifier" LIKE $1`, [`%-${run}@example.com`]);
    await db.destroy();
});

/** Someone with a confirmed account, and a browser that keeps their cookies. */
async function person(name) {
    const cookies = new Map();
    const call = async (path, body) => {
        const response = await auth.handler(
            new Request(`${origin}/api/auth${path}`, {
                method: body ? "POST" : "GET",
                headers: {
                    origin,
                    "user-agent": userAgent,
                    "content-type": "application/json",
                    cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join("; "),
                },
                body: body && JSON.stringify(body),
            }),
        );
        for (const cookie of response.headers.getSetCookie()) {
            const [pair] = cookie.split(";");
            const at = pair.indexOf("=");
            if (/max-age=0/i.test(cookie)) cookies.delete(pair.slice(0, at));
            else cookies.set(pair.slice(0, at), pair.slice(at + 1));
        }
        const data = await response.json().catch(() => null);
        assert.equal(response.status, 200, `${path}: ${JSON.stringify(data)}`);
        return data;
    };
    await call("/sign-up/email", { name, email: address(name), password });
    await call("/email-otp/verify-email", { email: address(name), otp: "666666" });
    const { user } = await call("/get-session");
    return { call, user, api: (organizationId) => callerOf(user, organizationId) };
}

const callerOf = (user, activeOrganizationId = null) =>
    createCallerFactory(appRouter)({
        db,
        session: user && { user, activeOrganizationId },
        storage: {},
        draft: async () => [],
    });

async function workspace(admin, name) {
    const { id } = await admin.api().organizations.create({ name, jobTitle: "CTO", profile });
    organizations.push(id);
    await admin.call("/organization/set-active", { organizationId: id });
    return id;
}

const told = ({ entries }) =>
    entries.map(({ actorName, action, subject }) => [actorName, action, subject]).reverse();

test("signing in and out and every change to the workspace are logged", { skip }, async () => {
    const boss = await person("boss");
    const id = await workspace(boss, "Acme");
    const karim = await person("karim");
    const invite = (name) =>
        boss.call("/organization/invite-member", { email: address(name), role: "member" });

    await boss.call("/organization/update", { organizationId: id, data: { name: "Acme 2" } });
    await boss.api(id).organizations.updateProfile(profile);
    await boss.api(id).organizations.setJobTitle({ jobTitle: "CEO" });
    await boss.call("/organization/cancel-invitation", { invitationId: (await invite("gone")).id });
    const first = await invite("karim");
    await karim.call("/organization/reject-invitation", { invitationId: first.id });
    const second = await invite("karim");
    const { member } = await karim.call("/organization/accept-invitation", { invitationId: second.id });
    const setRole = (role) => boss.call("/organization/update-member-role", { memberId: member.id, role });
    await setRole("admin");
    await setRole("member");
    await karim.call("/sign-out", {});
    await karim.call("/sign-in/email", { email: address("karim"), password });
    await boss.call("/organization/remove-member", { memberIdOrEmail: member.id });
    const newcomer = await invite("lina");
    await callerOf(null).invitations.join({ id: newcomer.id, name: "Lina", password });

    const page = await boss.api(id).logs.list({});
    assert.deepEqual(told(page), [
        ["boss", "workspace.created", "Acme"],
        ["boss", "workspace.renamed", "Acme 2"],
        ["boss", "workspace.profileUpdated", null],
        ["boss", "team.jobTitleChanged", "CEO"],
        ["boss", "team.invited", address("gone")],
        ["boss", "team.invitationCanceled", address("gone")],
        ["boss", "team.invited", address("karim")],
        ["karim", "team.invitationDeclined", null],
        ["boss", "team.invited", address("karim")],
        ["karim", "team.joined", null],
        ["boss", "team.promoted", "karim"],
        ["boss", "team.demoted", "karim"],
        ["karim", "account.signedOut", "Chrome · Mac"],
        ["karim", "account.signedIn", "Chrome · Mac"],
        ["boss", "team.removed", "karim"],
        ["boss", "team.invited", address("lina")],
        ["Lina", "team.joined", null],
    ]);
    assert.equal(page.total, 17);
    assert.equal(page.next, null);

    const search = (input) => boss.api(id).logs.list(input);
    assert.equal((await search({ area: "account" })).total, 2);
    assert.equal((await search({ area: "team", search: "KARIM" })).total, 7);
    assert.equal((await search({ search: "%" })).total, 0);

    await assert.rejects(karim.api(id).logs.list({}), { code: "FORBIDDEN" });
});

test("leaving is logged, a refused change is not, and another workspace sees neither", { skip }, async () => {
    const boss = await person("host");
    const id = await workspace(boss, "Host");
    const other = await person("other");
    const otherId = await workspace(other, "Other");
    const guest = await person("guest");
    const { id: invitationId } = await boss.call("/organization/invite-member", {
        email: address("guest"),
        role: "member",
    });
    await guest.call("/organization/accept-invitation", { invitationId });
    await assert.rejects(guest.call("/organization/update", { organizationId: id, data: { name: "Mine" } }));
    await assert.rejects(boss.call("/organization/leave", { organizationId: id }));
    await guest.call("/organization/leave", { organizationId: id });

    assert.deepEqual(told(await boss.api(id).logs.list({})).slice(-2), [
        ["guest", "team.joined", null],
        ["guest", "team.left", null],
    ]);
    assert.deepEqual(told(await other.api(otherId).logs.list({})), [["other", "workspace.created", "Other"]]);
});

test("the log is read in pages that neither repeat nor skip when entries arrive", { skip }, async () => {
    const boss = await person("pager");
    const id = await workspace(boss, "Pages");
    const fill = (count) =>
        db.query(
            `INSERT INTO "audit_log" ("organizationId", "actorName", "action")
             SELECT $1, 'Filler', 'account.signedIn' FROM generate_series(1, $2::int)`,
            [id, count],
        );
    await fill(59);
    const first = await boss.api(id).logs.list({});
    assert.equal(first.total, 60);
    await fill(5);
    const second = await boss.api(id).logs.list({ cursor: first.next });
    assert.equal(second.next, null);
    assert.equal(new Set([...first.entries, ...second.entries].map((entry) => entry.id)).size, 60);
});
