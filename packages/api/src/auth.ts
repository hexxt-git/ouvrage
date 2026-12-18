import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { typeormAdapter } from "@hedystia/better-auth-typeorm";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { emailOTP, organization } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/organization/access";
import type { DataSource } from "typeorm";
import {
    AUTH_BASE_PATH,
    INVITATION_DAYS,
    LOCALE_HEADER,
    OTP_LENGTH,
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    passwordProblems,
    type LiveEvent,
    type LogAction,
    type MemberRole,
} from "@ouvrage/shared";
import { audit } from "./audit.js";
import { AppDataSource } from "./data-source.js";
import { codeEmail, invitationEmail, localeFrom } from "./emails.js";
import { env, publicUrl } from "./env.js";
import { publish } from "./live.js";
import { log, logger } from "./logger.js";
import { email as plunk, type Email } from "./providers/email.js";
import { userName } from "./store/logs.js";
import { memberUserIds, membershipsOf } from "./store/organizations.js";
import { describeUserAgent } from "./user-agent.js";

const OTP_MINUTES = 10;

const ac = createAccessControl(defaultStatements);

export const roles = {
    admin: ac.newRole({
        organization: ["update", "delete"],
        member: ["create", "update", "delete"],
        invitation: ["create", "cancel"],
    }),
    member: ac.newRole({ organization: [], member: [], invitation: [] }),
} satisfies Record<MemberRole, unknown>;

/** OTPs are stored encrypted, not hashed, so the dev code below can look up the real one. */
function otpCipher(secret: string) {
    const key = createHash("sha256").update(`otp:${secret}`).digest();
    return {
        encrypt: async (otp: string) => {
            const iv = randomBytes(12);
            const cipher = createCipheriv("aes-256-gcm", key, iv);
            const data = Buffer.concat([cipher.update(otp, "utf8"), cipher.final()]);
            return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
        },
        decrypt: async (stored: string) => {
            const raw = Buffer.from(stored, "base64url");
            const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
            decipher.setAuthTag(raw.subarray(12, 28));
            return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
        },
    };
}

/** The endpoints that check an emailed code, and the code type each one checks. */
const OTP_PATHS: Record<string, (body: { type?: string }) => string | undefined> = {
    "/email-otp/verify-email": () => "email-verification",
    "/email-otp/reset-password": () => "forget-password",
    "/email-otp/check-verification-otp": (body) => body.type,
};

/** The endpoints that set a password, and the body field that carries it. */
const NEW_PASSWORD_FIELDS: Record<string, "password" | "newPassword"> = {
    "/sign-up/email": "password",
    "/email-otp/reset-password": "password",
    "/reset-password": "newPassword",
    "/change-password": "newPassword",
};

type MemberRef = { organizationId: string; userId: string; role: string };
type InvitationRef = { organizationId: string; email: string };
type AuditedChange = {
    organizationId: string;
    action: LogAction;
    subject?: string;
    /** Someone whose name is the subject. */
    subjectUserId?: string;
};

/**
 * The organization endpoints that go in the workspace log, read from what each one answers with.
 * Deleting a workspace deletes its log, so it has no entry.
 */
const AUDITED_PATHS: Record<string, (returned: any, body: any) => AuditedChange | undefined> = {
    "/organization/update": ({ id, name }: { id: string; name: string }, body) =>
        body.data?.name === undefined
            ? undefined
            : { organizationId: id, action: "workspace.renamed", subject: name },
    "/organization/invite-member": ({ organizationId, email }: InvitationRef) => ({
        organizationId,
        action: "team.invited",
        subject: email,
    }),
    "/organization/cancel-invitation": ({ organizationId, email }: InvitationRef) => ({
        organizationId,
        action: "team.invitationCanceled",
        subject: email,
    }),
    "/organization/reject-invitation": ({ invitation }: { invitation: InvitationRef }) => ({
        organizationId: invitation.organizationId,
        action: "team.invitationDeclined",
    }),
    "/organization/accept-invitation": ({ invitation }: { invitation: InvitationRef }) => ({
        organizationId: invitation.organizationId,
        action: "team.joined",
    }),
    "/organization/leave": ({ organizationId }: MemberRef) => ({ organizationId, action: "team.left" }),
    "/organization/remove-member": ({ member }: { member: MemberRef }) => ({
        organizationId: member.organizationId,
        action: "team.removed",
        subjectUserId: member.userId,
    }),
    "/organization/update-member-role": ({ organizationId, userId, role }: MemberRef) => ({
        organizationId,
        action: role === "admin" ? "team.promoted" : "team.demoted",
        subjectUserId: userId,
    }),
};

export type AuthProviders = { email: Email };

/** The migrations own the schema: the adapter never issues DDL of its own. */
export function createAuth(dataSource: DataSource, providers: AuthProviders = { email: plunk }) {
    const secret = env.AUTH_SECRET;
    const cipher = otpCipher(secret ?? "");
    const devCode = env.NODE_ENV === "production" ? undefined : env.AUTH_DEV_CODE;

    const send = (message: Parameters<Email["send"]>[0]) =>
        // Not awaited: the response time must not reveal whether an address has an account.
        void providers.email.send(message).catch((error) => logger.error("email: send failed", { error }));

    const notify = async (organizationId: string, extra: { userIds: string[]; event: LiveEvent }[] = []) => {
        try {
            const userIds = await memberUserIds(dataSource, organizationId);
            if (userIds.length)
                await publish(dataSource, {
                    userIds,
                    event: { type: "organization.changed", organizationId },
                });
            for (const envelope of extra) if (envelope.userIds.length) await publish(dataSource, envelope);
        } catch (error) {
            logger.error("live: publish failed", { error });
        }
    };
    /** The change is already saved by the time Better Auth reports it: a failure here is only logged. */
    const record = async (actor: { id: string; name: string }, change: AuditedChange) => {
        try {
            const { subjectUserId, ...entry } = change;
            const subject = subjectUserId ? await userName(dataSource, subjectUserId) : entry.subject;
            await dataSource.transaction((tx) => audit(tx, { ...entry, actor, subject }));
        } catch (error) {
            logger.error("audit: entry lost", { action: change.action, error });
        }
    };
    /** Signing in or out belongs to no workspace: it goes in the log of each one the person is in. */
    const recordEverywhere = async (
        { userId, userAgent }: { userId: string; userAgent?: string | null },
        action: LogAction,
    ) => {
        try {
            const subject = describeUserAgent(userAgent) ?? undefined;
            const name = await userName(dataSource, userId);
            if (name === null) return;
            for (const { organizationId } of await membershipsOf(dataSource, userId))
                await record({ id: userId, name }, { organizationId, action, subject });
        } catch (error) {
            logger.error("audit: entry lost", { action, error });
        }
    };
    const joinedOrLeft = (userId: string) => ({
        userIds: [userId],
        event: { type: "memberships.changed" } as const,
    });
    /** Members of a workspace being deleted, kept between the before and after hooks. */
    const deleting = new Map<string, string[]>();

    return betterAuth({
        database: typeormAdapter(dataSource),
        baseURL: publicUrl(),
        basePath: AUTH_BASE_PATH,
        secret,
        trustedOrigins: [publicUrl()],
        logger: {
            log: (level, message, ...args) => log(level, `auth: ${message}`, args.length ? { args } : {}),
        },
        rateLimit: { enabled: env.NODE_ENV === "production", storage: "database" },
        emailAndPassword: {
            enabled: true,
            minPasswordLength: PASSWORD_MIN_LENGTH,
            maxPasswordLength: PASSWORD_MAX_LENGTH,
            requireEmailVerification: true,
            revokeSessionsOnPasswordReset: true,
        },
        emailVerification: { autoSignInAfterVerification: true },
        session: { expiresIn: 30 * 24 * 60 * 60, cookieCache: { enabled: true, maxAge: 5 * 60 } },
        databaseHooks: {
            session: {
                create: { after: async (session) => recordEverywhere(session, "account.signedIn") },
                delete: {
                    after: async (session, ctx) => {
                        // Sessions are also deleted when they expire or a password is reset.
                        if (ctx?.path === "/sign-out") await recordEverywhere(session, "account.signedOut");
                    },
                },
            },
        },
        hooks: {
            before: createAuthMiddleware(async (ctx) => {
                const field = NEW_PASSWORD_FIELDS[ctx.path];
                const password: unknown = field && ctx.body?.[field];
                if (typeof password === "string" && passwordProblems(password).length)
                    throw new APIError("BAD_REQUEST", {
                        code: "PASSWORD_TOO_WEAK",
                        message: "Password too weak",
                    });
                const body = ctx.body as { email?: string; otp?: string; type?: string } | undefined;
                // With `requireEmailVerification`, Better Auth answers a taken address with a fake success.
                if (
                    ctx.path === "/sign-up/email" &&
                    typeof body?.email === "string" &&
                    (await ctx.context.internalAdapter.findUserByEmail(body.email.toLowerCase()))
                )
                    throw new APIError("UNPROCESSABLE_ENTITY", {
                        code: "USER_ALREADY_EXISTS",
                        message: "User already exists",
                    });
                const typeOf = OTP_PATHS[ctx.path];
                if (!devCode || !typeOf || !body?.email || body.otp !== devCode) return;
                const type = typeOf(body);
                if (!type) return;
                const stored = await ctx.context.internalAdapter.findVerificationValue(
                    `${type}-otp-${body.email.toLowerCase()}`,
                );
                if (!stored) return;
                const encrypted = stored.value.slice(0, stored.value.lastIndexOf(":"));
                return { context: { body: { ...body, otp: await cipher.decrypt(encrypted) } } };
            }),
            after: createAuthMiddleware(async (ctx) => {
                const { returned } = ctx.context;
                const changeOf = AUDITED_PATHS[ctx.path];
                if (!changeOf || !returned || returned instanceof Error) return;
                const user = (await getSessionFromCtx(ctx))?.user;
                const change = changeOf(returned, ctx.body);
                if (!user || !change) return;
                await record(user, change);
                if (change.action === "team.left")
                    await notify(change.organizationId, [joinedOrLeft(user.id)]);
            }),
        },
        plugins: [
            emailOTP({
                otpLength: OTP_LENGTH,
                expiresIn: OTP_MINUTES * 60,
                allowedAttempts: 5,
                storeOTP: cipher,
                overrideDefaultEmailVerification: true,
                sendVerificationOnSignUp: true,
                disableSignUp: true,
                async sendVerificationOTP({ email, otp, type }, ctx) {
                    if (type !== "email-verification" && type !== "forget-password") return;
                    const locale = localeFrom(
                        ctx?.request?.headers.get(LOCALE_HEADER) ?? ctx?.headers?.get(LOCALE_HEADER),
                    );
                    const purpose = type === "email-verification" ? "verify" : "reset";
                    send(codeEmail({ locale, to: email, otp, purpose, minutes: OTP_MINUTES }));
                },
            }),
            organization({
                ac,
                roles,
                creatorRole: "admin",
                // Workspaces are created by onboarding (`organizations.create`), which also saves the profile.
                allowUserToCreateOrganization: false,
                membershipLimit: 1000,
                invitationExpiresIn: INVITATION_DAYS * 24 * 60 * 60,
                cancelPendingInvitationsOnReInvite: true,
                schema: {
                    member: {
                        additionalFields: { jobTitle: { type: "string", required: false, input: false } },
                    },
                },
                async sendInvitationEmail(data, request) {
                    send(
                        invitationEmail({
                            locale: localeFrom(request?.headers.get(LOCALE_HEADER)),
                            to: data.email,
                            organizationName: data.organization.name,
                            inviterName: data.inviter.user.name,
                            role: data.role === "admin" ? "admin" : "member",
                            url: `${publicUrl()}/app/invite/${encodeURIComponent(data.id)}`,
                            days: INVITATION_DAYS,
                        }),
                    );
                },
                organizationHooks: {
                    afterUpdateOrganization: async ({ member }) => {
                        const userIds = await memberUserIds(dataSource, member.organizationId);
                        await notify(member.organizationId, [
                            { userIds, event: { type: "memberships.changed" } },
                        ]);
                    },
                    beforeDeleteOrganization: async ({ organization }) => {
                        deleting.set(organization.id, await memberUserIds(dataSource, organization.id));
                    },
                    afterDeleteOrganization: async ({ organization }) => {
                        const userIds = deleting.get(organization.id) ?? [];
                        deleting.delete(organization.id);
                        if (userIds.length)
                            await publish(dataSource, {
                                userIds,
                                event: { type: "memberships.changed" },
                            }).catch((error) => logger.error("live: publish failed", { error }));
                    },
                    afterUpdateMemberRole: async ({ member }) =>
                        notify(member.organizationId, [joinedOrLeft(member.userId)]),
                    afterRemoveMember: async ({ member, organization }) =>
                        notify(organization.id, [joinedOrLeft(member.userId)]),
                    afterCreateInvitation: async ({ organization }) => notify(organization.id),
                    afterCancelInvitation: async ({ organization }) => notify(organization.id),
                    afterRejectInvitation: async ({ organization }) => notify(organization.id),
                    afterAcceptInvitation: async ({ organization, user }) =>
                        notify(organization.id, [joinedOrLeft(user.id)]),
                },
            }),
        ],
    });
}

export type Auth = ReturnType<typeof createAuth>;
export type AuthSession = Auth["$Infer"]["Session"];

export const auth = createAuth(AppDataSource);
