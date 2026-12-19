import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
    auditFactsSchema,
    auditReport,
    LOCALES,
    proposedFacts,
    uploadedSchema,
    type AuditDetail,
    type AuditSummary,
    type LogAction,
} from "@ouvrage/shared";
import { audit } from "../audit.js";
import { auditInBackground, auditsChanged } from "../auditing.js";
import { logger } from "../logger.js";
import { checkUpload } from "../reading.js";
import {
    auditPage,
    confirmAuditFacts,
    deleteAudit,
    findAudit,
    insertAudit,
    type AuditRow,
} from "../store/audits.js";
import type { Db } from "../store/db.js";
import { mayRemove, organizationProcedure, router, type SessionUser } from "../trpc.js";

const id = z.uuid();

/** The confirmed facts, or the proposed ones until people confirm them. */
const factsOf = (row: AuditRow) => row.facts ?? proposedFacts(row.proposals);

function summaryOf(row: AuditRow): AuditSummary {
    const report = row.status === "ready" ? auditReport(factsOf(row), row.fields) : null;
    return {
        id: row.id,
        name: row.name,
        title: row.title,
        status: row.status,
        confirmed: row.facts !== null,
        counts: report?.counts ?? null,
        createdAt: row.createdAt,
        createdBy:
            row.creatorName && row.creatorEmail ? { name: row.creatorName, email: row.creatorEmail } : null,
    };
}

/** Records it in the workspace's log and tells the members, in the transaction of the change. */
async function recorded(
    tx: Db,
    { organizationId, user }: { organizationId: string; user: SessionUser },
    action: LogAction,
    subject: string,
) {
    await audit(tx, { organizationId, actor: user, action, subject });
    await auditsChanged(tx, organizationId);
}

/** An audit of the workspace, or not found. */
const auditProcedure = organizationProcedure.input(z.object({ id })).use(async ({ ctx, input, next }) => {
    const row = await findAudit(ctx.db, ctx.organizationId, input.id);
    if (!row) throw new TRPCError({ code: "NOT_FOUND" });
    return next({ ctx: { ...ctx, audit: row } });
});

export const auditsRouter = router({
    /** The workspace's audits, the newest first. */
    list: organizationProcedure
        .input(z.object({ cursor: z.string().max(100).nullish() }))
        .query(async ({ ctx, input }) => {
            const page = await auditPage(ctx.db, ctx.organizationId, input.cursor);
            return { audits: page.rows.map(summaryOf), next: page.next };
        }),

    /** The report is worked out here, from what was read and the facts: never stored. */
    get: auditProcedure.query(({ ctx }): AuditDetail => {
        const row = ctx.audit;
        const facts = factsOf(row);
        return {
            ...summaryOf(row),
            proposals: row.proposals,
            facts,
            report: row.status === "ready" ? auditReport(facts, row.fields) : null,
            incomplete: row.incomplete,
            canRemove: mayRemove(ctx)(row.createdById),
        };
    }),

    /** Takes a file already uploaded; it is read once this has answered. Demo workspaces never call the model. */
    create: organizationProcedure
        .meta({ audit: "audit.created" })
        .input(z.object({ file: uploadedSchema, locale: z.enum(LOCALES) }))
        .mutation(async ({ ctx, input }) => {
            if (ctx.member.demo)
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: "Demo workspaces don't audit files.",
                });
            if (!ctx.agent.configured())
                throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The agent is not configured." });
            const file = await checkUpload(ctx, input.file);
            const created = await ctx.db.transaction(async (tx) => {
                const made = await insertAudit(tx, {
                    organizationId: ctx.organizationId,
                    createdById: ctx.userId,
                    ...file,
                });
                await recorded(
                    tx,
                    { organizationId: ctx.organizationId, user: ctx.session.user },
                    "audit.created",
                    file.name,
                );
                return made;
            });
            auditInBackground(
                ctx,
                { id: created, key: file.key, name: file.name, mime: file.mime },
                input.locale,
            );
            return { id: created };
        }),

    /** The facts as people set them; the report follows from them at once. */
    confirm: auditProcedure
        .meta({ audit: "audit.confirmed" })
        .input(z.object({ facts: auditFactsSchema }))
        .mutation(async ({ ctx, input }) => {
            const row = ctx.audit;
            if (row.status !== "ready")
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: "The file hasn't been read yet.",
                });
            await ctx.db.transaction(async (tx) => {
                await confirmAuditFacts(tx, ctx.organizationId, row.id, input.facts);
                await recorded(
                    tx,
                    { organizationId: ctx.organizationId, user: ctx.session.user },
                    "audit.confirmed",
                    row.title ?? row.name,
                );
            });
        }),

    /** Whoever uploaded it, or an admin. Its file goes too. */
    remove: auditProcedure.meta({ audit: "audit.removed" }).mutation(async ({ ctx }) => {
        const row = ctx.audit;
        if (!mayRemove(ctx)(row.createdById)) throw new TRPCError({ code: "FORBIDDEN" });
        await ctx.db.transaction(async (tx) => {
            await deleteAudit(tx, ctx.organizationId, row.id);
            await recorded(
                tx,
                { organizationId: ctx.organizationId, user: ctx.session.user },
                "audit.removed",
                row.title ?? row.name,
            );
        });
        await ctx.storage
            .remove(row.key)
            .catch((error: unknown) => logger.error("storage: a file was left behind", { error }));
    }),
});
