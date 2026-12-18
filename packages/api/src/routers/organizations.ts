import { TRPCError } from "@trpc/server";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import {
    jobTitleSchema,
    newPasswordSchema,
    onboardingSchema,
    organizationProfileSchema,
} from "@ouvrage/shared";
import { audit } from "../audit.js";
import { publish } from "../live.js";
import {
    createOrganization,
    invitation,
    joinWithNewAccount,
    memberUserIds,
    membershipsOf,
    organizationDetails,
    saveProfile,
    setDemo,
    setJobTitle,
    team,
} from "../store/organizations.js";
import { deleteResearch } from "../store/research.js";
import { insertSource } from "../store/sources.js";
import {
    adminProcedure,
    organizationProcedure,
    protectedProcedure,
    publicProcedure,
    router,
} from "../trpc.js";

const changed = (organizationId: string) => ({ type: "organization.changed" as const, organizationId });

export const organizationsRouter = router({
    /** Every workspace the caller belongs to, and the one their session works in. */
    mine: protectedProcedure.query(async ({ ctx }) => ({
        memberships: await membershipsOf(ctx.db, ctx.userId),
        activeOrganizationId: ctx.session.activeOrganizationId ?? null,
    })),

    current: organizationProcedure.query(async ({ ctx }) => {
        const details = await organizationDetails(ctx.db, ctx.organizationId);
        if (!details) throw new TRPCError({ code: "NOT_FOUND" });
        return { ...details, role: ctx.member.role, jobTitle: ctx.member.jobTitle };
    }),

    /** Onboarding's last step: the workspace and its profile, with the caller as its admin. */
    create: protectedProcedure
        .meta({ audit: ["workspace.created", "knowledge.added"] })
        .input(onboardingSchema)
        .mutation(async ({ ctx, input }) =>
            ctx.db.transaction(async (tx) => {
                const created = await createOrganization(tx, ctx.userId, input);
                await audit(tx, {
                    organizationId: created.id,
                    actor: ctx.session.user,
                    action: "workspace.created",
                    subject: input.name,
                });
                if (input.about) {
                    await insertSource(tx, {
                        organizationId: created.id,
                        createdById: ctx.userId,
                        projectIds: [],
                        ...input.about,
                        file: null,
                        status: "ready",
                    });
                    await audit(tx, {
                        organizationId: created.id,
                        actor: ctx.session.user,
                        action: "knowledge.added",
                        subject: input.about.title,
                    });
                }
                await deleteResearch(tx, ctx.userId);
                await publish(tx, { userIds: [ctx.userId], event: { type: "memberships.changed" } });
                return created;
            }),
        ),

    updateProfile: adminProcedure
        .meta({ audit: "workspace.profileUpdated" })
        .input(organizationProfileSchema)
        .mutation(async ({ ctx, input }) =>
            ctx.db.transaction(async (tx) => {
                await saveProfile(tx, ctx.organizationId, input);
                await audit(tx, {
                    organizationId: ctx.organizationId,
                    actor: ctx.session.user,
                    action: "workspace.profileUpdated",
                });
                await publish(tx, {
                    userIds: await memberUserIds(tx, ctx.organizationId),
                    event: changed(ctx.organizationId),
                });
            }),
        ),

    /** A demo workspace shows sample projects and scripted answers, and never calls the model. */
    setDemo: adminProcedure
        .meta({ audit: ["workspace.demoOn", "workspace.demoOff"] })
        .input(z.object({ demo: z.boolean() }))
        .mutation(async ({ ctx, input: { demo } }) =>
            ctx.db.transaction(async (tx) => {
                if (ctx.member.demo === demo) return;
                await setDemo(tx, ctx.organizationId, demo);
                await audit(tx, {
                    organizationId: ctx.organizationId,
                    actor: ctx.session.user,
                    action: demo ? "workspace.demoOn" : "workspace.demoOff",
                });
                await publish(tx, {
                    userIds: await memberUserIds(tx, ctx.organizationId),
                    event: { type: "demo.changed", organizationId: ctx.organizationId },
                });
            }),
        ),

    setJobTitle: organizationProcedure
        .meta({ audit: "team.jobTitleChanged" })
        .input(z.object({ jobTitle: jobTitleSchema.nullable() }))
        .mutation(async ({ ctx, input }) =>
            ctx.db.transaction(async (tx) => {
                await setJobTitle(tx, ctx.userId, ctx.organizationId, input.jobTitle);
                await audit(tx, {
                    organizationId: ctx.organizationId,
                    actor: ctx.session.user,
                    action: "team.jobTitleChanged",
                    subject: input.jobTitle,
                });
                await publish(tx, {
                    userIds: await memberUserIds(tx, ctx.organizationId),
                    event: changed(ctx.organizationId),
                });
            }),
        ),

    /** Members and pending invitations. Changes go through Better Auth, which checks permissions. */
    team: organizationProcedure.query(({ ctx }) => team(ctx.db, ctx.organizationId)),
});

const invitationId = z.string().min(1).max(100);

export const invitationsRouter = router({
    /** Anyone holding the emailed link may read what it invites them to. */
    get: publicProcedure.input(z.object({ id: invitationId })).query(async ({ ctx, input }) => {
        const found = await invitation(ctx.db, input.id);
        if (!found) throw new TRPCError({ code: "NOT_FOUND" });
        const { organizationId: _, ...details } = found;
        return { ...details, expired: found.expiresAt.getTime() <= Date.now() };
    }),

    /**
     * An invited person without an account sets their name and password. Their address is verified
     * by the link having reached it. The client signs in with the password afterwards.
     */
    join: publicProcedure
        .meta({ audit: "team.joined" })
        .input(
            z.object({
                id: invitationId,
                name: z.string().trim().min(1).max(120),
                password: newPasswordSchema,
            }),
        )
        .mutation(async ({ ctx, input }) => {
            const found = await invitation(ctx.db, input.id);
            if (!found) throw new TRPCError({ code: "NOT_FOUND" });
            if (found.hasAccount) throw new TRPCError({ code: "CONFLICT", message: "account exists" });
            const passwordHash = await hashPassword(input.password);
            const joined = await ctx.db.transaction(async (tx) => {
                const result = await joinWithNewAccount(tx, {
                    invitationId: input.id,
                    name: input.name,
                    passwordHash,
                });
                if (!result) return null;
                await audit(tx, {
                    organizationId: result.organizationId,
                    actor: { id: result.userId, name: input.name },
                    action: "team.joined",
                });
                await publish(tx, {
                    userIds: await memberUserIds(tx, result.organizationId),
                    event: changed(result.organizationId),
                });
                return result;
            });
            if (!joined)
                throw new TRPCError({ code: "PRECONDITION_FAILED", message: "invitation unavailable" });
            return { email: joined.email };
        }),
});
