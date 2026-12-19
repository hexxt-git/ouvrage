import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { auditFactsSchema, auditReport, LOCALES, proposedFacts, type AuditDetail } from "@ouvrage/shared";
import { audit } from "../audit.js";
import { issuesOfAudit, syncAuditIssues } from "../audit-issues.js";
import { auditInBackground } from "../auditing.js";
import { openIn } from "../issues.js";
import {
    auditedDocument,
    confirmAuditFacts,
    restartAudit,
    type AuditedDocument,
    type AuditRow,
} from "../store/audits.js";
import { documentIssues } from "../store/issues.js";
import { tellDocument } from "../tell.js";
import { organizationProcedure, router } from "../trpc.js";

/** The confirmed facts, or the proposed ones until people confirm them. */
const factsOf = ({ facts, proposals }: AuditRow) => facts ?? proposedFacts(proposals);

const isLocked = ({ status, archived }: AuditedDocument) => archived || status === "approved";

const refuse = (message: string) => new TRPCError({ code: "PRECONDITION_FAILED", message });

const REVIEW_SOON_MS = 60_000;
/** Its first reading is on its way, and not put off after a failure. */
const isDue = ({ reviewed, reviewDueAt }: AuditedDocument) =>
    !reviewed && reviewDueAt !== null && reviewDueAt.getTime() < Date.now() + REVIEW_SOON_MS;

const documentProcedure = organizationProcedure
    .input(z.object({ documentId: z.string().min(1).max(100) }))
    .use(async ({ ctx, input, next }) => {
        const document = await auditedDocument(ctx.db, ctx.organizationId, input.documentId);
        if (!document) throw new TRPCError({ code: "NOT_FOUND" });
        return next({ ctx: { ...ctx, document } });
    });

/** To change one: its text can be changed, and its audit isn't under way. */
const auditProcedure = documentProcedure.use(({ ctx, next }) => {
    const { document } = ctx;
    if (!document.audit) throw new TRPCError({ code: "NOT_FOUND" });
    if (isLocked(document)) throw refuse("The document can't be changed.");
    if (document.audit.status === "reading") throw refuse("The document is being read.");
    return next({ ctx: { ...ctx, row: document.audit } });
});

export const auditsRouter = router({
    /** The report is worked out here, from what was read and the facts: never stored. */
    get: documentProcedure.query(async ({ ctx }): Promise<AuditDetail> => {
        const { document, db, agent, member } = ctx;
        const { id, title, kind, project, markdown, audit: row } = document;
        const facts = row ? factsOf(row) : {};
        const locked = isLocked(document);
        return {
            document: { id, title, kind, project },
            status: row?.status ?? null,
            confirmed: Boolean(row?.facts),
            proposals: row?.proposals ?? {},
            facts,
            report: row?.status === "ready" ? auditReport(facts, row.fields) : null,
            incomplete: row?.incomplete ?? null,
            issues: openIn(markdown, await documentIssues(db, id)),
            reviewing: !locked && !member.demo && agent.configured() && isDue(document),
            locked,
        };
    }),

    /** The facts as people set them; the report and the issues follow from them at once. */
    confirm: auditProcedure
        .meta({ audit: "audit.confirmed" })
        .input(z.object({ facts: auditFactsSchema }))
        .mutation(async ({ ctx, input: { facts } }) => {
            const { row, document, organizationId } = ctx;
            if (row.status !== "ready") throw refuse("The document hasn't been audited.");
            await ctx.db.transaction(async (tx) => {
                await confirmAuditFacts(tx, row.id, facts);
                await syncAuditIssues(
                    tx,
                    organizationId,
                    document.id,
                    issuesOfAudit(row, facts),
                    issuesOfAudit(row, factsOf(row)),
                );
                await audit(tx, {
                    organizationId,
                    actor: ctx.session.user,
                    action: "audit.confirmed",
                    subject: document.title,
                });
                await tellDocument(tx, organizationId, document.id);
            });
        }),

    /** Reads the text as it stands now, after a failure or once it was changed. The confirmed facts stay. */
    again: auditProcedure
        .meta({ audit: "audit.created" })
        .input(z.object({ locale: z.enum(LOCALES) }))
        .mutation(async ({ ctx, input: { locale } }) => {
            const { row, document, organizationId } = ctx;
            if (ctx.member.demo || !ctx.agent.configured()) throw refuse("The agent is off.");
            const { markdown, id: documentId } = document;
            const restarted = await ctx.db.transaction(async (tx) => {
                if (!(await restartAudit(tx, row.id, markdown))) return false;
                await audit(tx, {
                    organizationId,
                    actor: ctx.session.user,
                    action: "audit.created",
                    subject: document.title,
                });
                await tellDocument(tx, organizationId, documentId);
                return true;
            });
            if (restarted) auditInBackground(ctx, { id: row.id, documentId, markdown }, locale);
        }),
});
