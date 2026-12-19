import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { INVITES_PER_REQUEST } from "@ouvrage/shared";

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL is not set";

// createAuth reads the dev code once, when it is called.
process.env.AUTH_DEV_CODE = "666666";
const { appRouter, createAuth, createCallerFactory, createDataSource } = await import("../dist/index.js");

const run = randomUUID().slice(0, 8);
const address = (name) => `${name}-${run}@example.com`;
const origin = "http://localhost:5190";
const password = "Correct horse 1!";

let db;
let auth;
let strictAuth;
const sent = [];
const email = { send: async (message) => void sent.push(message) };

before(async () => {
    if (skip) return;
    db = createDataSource(url);
    await db.initialize();
    auth = createAuth(db, { email });
    // Production limits requests, and counts those of the last run too.
    await db.query(`DELETE FROM "rateLimit"`);
    const { NODE_ENV } = process.env;
    process.env.NODE_ENV = "production";
    strictAuth = createAuth(db, { email });
    if (NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = NODE_ENV;
});

after(async () => {
    if (skip) return;
    await db.query(
        `DELETE FROM "organization" WHERE "id" IN (
            SELECT m."organizationId" FROM "member" m JOIN "user" u ON u."id" = m."userId" WHERE u."email" LIKE $1)`,
        [`%-${run}@example.com`],
    );
    await db.query(`DELETE FROM "user" WHERE "email" LIKE $1`, [`%-${run}@example.com`]);
    await db.query(`DELETE FROM "verification" WHERE "identifier" LIKE $1`, [`%-${run}@example.com`]);
    await db.destroy();
});

/** A browser: keeps cookies between calls to the real HTTP handler. */
function browser(on = () => auth) {
    const cookies = new Map();
    return async (path, body, headers = {}) => {
        const response = await on().handler(
            new Request(`${origin}/api/auth${path}`, {
                method: body ? "POST" : "GET",
                headers: {
                    origin,
                    "content-type": "application/json",
                    cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join("; "),
                    ...headers,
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
        return { status: response.status, data: await response.json().catch(() => null) };
    };
}

const lastTo = (to) => sent.findLast((message) => message.to === to);
const codeIn = (message) => message.subject.match(/\d{6}/)[0];

async function signedUp(name) {
    const call = browser();
    await call("/sign-up/email", { name, email: address(name), password });
    const verified = await call("/email-otp/verify-email", { email: address(name), otp: "666666" });
    assert.equal(verified.status, 200, JSON.stringify(verified.data));
    return call;
}

async function workspace(call) {
    const { data } = await call("/get-session");
    const caller = createCallerFactory(appRouter)({
        db,
        session: { user: data.user, activeOrganizationId: null },
        storage: {},
        agent: { configured: () => true },
    });
    const { id } = await caller.organizations.create({
        name: `Acme ${run}`,
        jobTitle: "CTO",
        profile: {
            industries: ["software"],
            goal: "speed",
            source: null,
            standards: "custom",
            preset: null,
        },
    });
    assert.equal((await call("/organization/set-active", { organizationId: id })).status, 200);
    return id;
}

test("an account signs in only once its address is confirmed with the emailed code", { skip }, async () => {
    const call = browser();
    const to = address("ada");
    const weak = await call("/sign-up/email", { name: "Ada", email: to, password: "correct horse" });
    assert.equal(weak.status, 400);
    await call("/sign-up/email", { name: "Ada", email: to, password }, { "x-ouvrage-locale": "fr" });
    assert.match(lastTo(to).subject, /Votre code/);

    const early = await call("/sign-in/email", { email: to, password });
    assert.deepEqual([early.status, early.data.code], [403, "EMAIL_NOT_VERIFIED"]);

    const code = codeIn(lastTo(to));
    const wrong = await call("/email-otp/verify-email", {
        email: to,
        otp: code === "111111" ? "222222" : "111111",
    });
    assert.equal(wrong.data.code, "INVALID_OTP");
    assert.equal((await call("/email-otp/verify-email", { email: to, otp: code })).status, 200);
    assert.equal((await call("/get-session")).data.user.emailVerified, true);
});

test("signing up with a taken address says so, confirmed or not, and sends nothing", { skip }, async () => {
    const to = address("taken");
    const signUp = (email) => browser()("/sign-up/email", { name: "Taken", email, password });
    assert.equal((await signUp(to)).status, 200);
    const count = () => sent.filter((message) => message.to === to).length;
    const before = count();

    const unconfirmed = await signUp(to.toUpperCase());
    assert.deepEqual([unconfirmed.status, unconfirmed.data.code], [422, "USER_ALREADY_EXISTS"]);
    await browser()("/email-otp/verify-email", { email: to, otp: "666666" });
    assert.equal((await signUp(to)).data.code, "USER_ALREADY_EXISTS");
    assert.equal(count(), before);
});

test("the dev code passes outside production and is refused in it", { skip }, async () => {
    const call = browser(() => strictAuth);
    const to = address("strict");
    await call("/sign-up/email", { name: "Strict", email: to, password });
    const refused = await call("/email-otp/verify-email", { email: to, otp: "666666" });
    assert.equal(refused.data.code, "INVALID_OTP");
    await signedUp("dev");
});

test("a forgotten password is replaced with an emailed code", { skip }, async () => {
    await signedUp("forgetful");
    const call = browser();
    const to = address("forgetful");
    await call("/email-otp/send-verification-otp", { email: to, type: "forget-password" });
    const reset = await call("/email-otp/reset-password", {
        email: to,
        otp: codeIn(lastTo(to)),
        password: "A new password 2!",
    });
    assert.equal(reset.status, 200, JSON.stringify(reset.data));
    assert.equal((await call("/sign-in/email", { email: to, password })).status, 401);
    assert.equal((await call("/sign-in/email", { email: to, password: "A new password 2!" })).status, 200);
});

test(
    "an invitation is emailed, accepted by its recipient only, and admins stay in charge",
    { skip },
    async () => {
        const admin = await signedUp("boss");
        const organizationId = await workspace(admin);
        const to = address("karim");
        const invited = await admin("/organization/invite-member", { email: to, role: "member" });
        assert.equal(invited.status, 200, JSON.stringify(invited.data));
        assert.match(lastTo(to).html, new RegExp(`/app/invite/${invited.data.id}`));

        const stranger = await signedUp("stranger");
        assert.equal(
            (await stranger("/organization/accept-invitation", { invitationId: invited.data.id })).status,
            403,
        );

        const karim = await signedUp("karim");
        const accepted = await karim("/organization/accept-invitation", { invitationId: invited.data.id });
        assert.equal(accepted.status, 200, JSON.stringify(accepted.data));
        await karim("/organization/set-active", { organizationId });

        const forbidden = await karim("/organization/invite-member", { email: address("x"), role: "member" });
        assert.equal(forbidden.status, 403);
        assert.equal((await karim("/organization/delete", { organizationId })).status, 403);
        assert.equal(
            (await karim("/organization/create", { name: "Side", slug: `side-${run}` })).status,
            403,
        );

        const alone = await admin("/organization/leave", { organizationId });
        assert.equal(alone.data.code, "YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER");

        const memberId = accepted.data.member.id;
        const promoted = await admin("/organization/update-member-role", { memberId, role: "admin" });
        assert.equal(promoted.status, 200, JSON.stringify(promoted.data));
        assert.equal((await admin("/organization/leave", { organizationId })).status, 200);
        assert.equal((await karim("/organization/delete", { organizationId })).status, 200);
    },
);

test(
    "an invited newcomer joins from the link and signs in with the password they set",
    { skip },
    async () => {
        const admin = await signedUp("host");
        await workspace(admin);
        const to = address("newcomer");
        const { data } = await admin("/organization/invite-member", { email: to, role: "admin" });
        const anyone = createCallerFactory(appRouter)({
            db,
            session: null,
            storage: {},
            agent: { configured: () => true },
        });
        await anyone.invitations.join({ id: data.id, name: "Newcomer", password });
        assert.equal((await browser()("/sign-in/email", { email: to, password })).status, 200);
    },
);

test("resending an invitation emails it again", { skip }, async () => {
    const admin = await signedUp("resender");
    await workspace(admin);
    const to = address("slow");
    const first = await admin("/organization/invite-member", { email: to, role: "member" });
    const again = await admin("/organization/invite-member", { email: to, role: "member", resend: true });
    assert.equal(again.status, 200, JSON.stringify(again.data));
    assert.equal(sent.filter((message) => message.to === to).length, 2);
    const pending = await db.query(
        `SELECT "id" FROM "invitation" WHERE "email" = $1 AND "status" = 'pending'`,
        [to],
    );
    assert.equal(pending.length, 1);
    assert.ok(lastTo(to).html.includes(pending[0].id), `${first.data.id} ${pending[0].id}`);
});

test("a full invite list goes out in a row, each person with their own role", { skip }, async () => {
    await workspace(await signedUp("lister"));
    // Rate limits are on in production only, and count per address.
    const strict = browser(() => strictAuth);
    const admin = (path, body) => strict(path, body, { "x-forwarded-for": "203.0.113.7" });
    assert.equal((await admin("/sign-in/email", { email: address("lister"), password })).status, 200);
    const [{ organizationId }] = (await admin("/organization/list")).data.map(({ id }) => ({
        organizationId: id,
    }));
    await admin("/organization/set-active", { organizationId });

    const people = Array.from({ length: INVITES_PER_REQUEST }, (_, index) => ({
        email: address(`guest${index}`),
        role: index % 3 ? "member" : "admin",
    }));
    const ids = new Map();
    for (const person of people) {
        const { status, data } = await admin("/organization/invite-member", person);
        assert.equal(status, 200, JSON.stringify(data));
        ids.set(person.email, data.id);
        assert.ok(lastTo(person.email).html.includes(data.id));
    }

    const pending = await db.query(
        `SELECT "email", "role" FROM "invitation" WHERE "organizationId" = $1 AND "status" = 'pending'`,
        [organizationId],
    );
    const byEmail = (a, b) => a.email.localeCompare(b.email);
    assert.deepEqual(
        pending.map(({ email, role }) => ({ email, role })).sort(byEmail),
        people.toSorted(byEmail),
    );

    const again = await admin("/organization/invite-member", people[0]);
    assert.equal(again.status, 200, JSON.stringify(again.data));
    const replaced = await db.query(
        `SELECT "id" FROM "invitation" WHERE "email" = $1 AND "status" = 'pending'`,
        [people[0].email],
    );
    assert.deepEqual(replaced, [{ id: again.data.id }]);
    ids.set(people[0].email, again.data.id);
    const self = await admin("/organization/invite-member", { email: address("lister"), role: "member" });
    assert.equal(self.data.code, "USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION");

    const anyone = createCallerFactory(appRouter)({
        db,
        session: null,
        storage: {},
        agent: { configured: () => true },
    });
    for (const { email, role } of people.slice(0, 2)) {
        const id = ids.get(email);
        const details = await anyone.invitations.get({ id });
        assert.deepEqual([details.email, details.role, details.inviterName], [email, role, "lister"]);
        await anyone.invitations.join({ id, name: "Guest", password });
        const [member] = await db.query(
            `SELECT m."role" FROM "member" m JOIN "user" u ON u."id" = m."userId" WHERE u."email" = $1`,
            [email],
        );
        assert.equal(member.role, role);
    }
});

test("an invitation declined by its recipient can no longer be used", { skip }, async () => {
    const admin = await signedUp("declined");
    await workspace(admin);
    const { data } = await admin("/organization/invite-member", { email: address("shy"), role: "member" });
    const shy = await signedUp("shy");
    assert.equal((await shy("/organization/reject-invitation", { invitationId: data.id })).status, 200);
    const anyone = createCallerFactory(appRouter)({
        db,
        session: null,
        storage: {},
        agent: { configured: () => true },
    });
    assert.equal((await anyone.invitations.get({ id: data.id })).status, "rejected");
    const late = await shy("/organization/accept-invitation", { invitationId: data.id });
    assert.notEqual(late.status, 200);
});
