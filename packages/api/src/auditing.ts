import type { Agent } from "@ouvrage/agent";
import { proposedFacts, type Locale } from "@ouvrage/shared";
import type { DataSource } from "typeorm";
import { runAgent } from "./agent-runs.js";
import { issuesOfAudit, syncAuditIssues } from "./audit-issues.js";
import { AppDataSource } from "./data-source.js";
import { logger } from "./logger.js";
import { inTurn } from "./reading.js";
import { holdReview } from "./review.js";
import { failSilentAudits, settleAudit, stillAuditing } from "./store/audits.js";
import { tellDocument } from "./tell.js";

type AuditingContext = { db: DataSource; agent: Agent; organizationId: string };
type Started = { id: string; documentId: string; markdown: string };

const ALIVE_EVERY_MS = 30_000;
/** Several missed beats: the process that was reading is gone. */
const SILENT_SECONDS = 180;

/** Has the agent read a text for its audit. What the rules find in it becomes issues of the document. */
async function readAudit(ctx: AuditingContext, { id, documentId, markdown }: Started, locale: Locale) {
    const { db, organizationId } = ctx;
    const alive = setInterval(
        () =>
            void stillAuditing(db, id).catch((error: unknown) =>
                logger.error("auditing: beat missed", { error }),
            ),
        ALIVE_EVERY_MS,
    );
    try {
        const { facts: proposals, fields } = await inTurn(() =>
            runAgent(ctx, "audit", (agent, options) => agent.audit({ markdown, locale }, options)),
        );
        await db.transaction(async (tx) => {
            const settled = await settleAudit(tx, id, { status: "ready", proposals, fields });
            if (!settled) return;
            const facts = settled.facts ?? proposedFacts(proposals);
            const found = issuesOfAudit({ markdown, proposals, fields }, facts);
            await syncAuditIssues(tx, organizationId, documentId, found);
        });
    } catch (error) {
        logger.error("auditing: a document could not be audited", { error, documentId });
        await settleAudit(db, id, { status: "failed" });
    } finally {
        clearInterval(alive);
    }
    await tellDocument(db, organizationId, documentId);
}

/**
 * Reads on after the request that asked for it has been answered. The review waits until then: it has to know what the
 * rules found, or it would find the same.
 */
export function auditInBackground(ctx: AuditingContext, audit: Started, locale: Locale) {
    const release = holdReview(audit.documentId);
    void readAudit(ctx, audit, locale)
        .catch((error: unknown) =>
            logger.error("auditing: no outcome kept", { error, documentId: audit.documentId }),
        )
        .finally(release);
}

/** Settles the readings a stopped process left, now and every minute. */
export function startAuditing(db: DataSource = AppDataSource): { stop(): void } {
    const look = async () => {
        try {
            for (const { organizationId, documentId } of await failSilentAudits(db, SILENT_SECONDS))
                if (documentId) await tellDocument(db, organizationId, documentId);
        } catch (error) {
            logger.error("auditing: cut readings not settled", { error });
        }
    };
    void look();
    const timer = setInterval(() => void look(), 60_000);
    return { stop: () => clearInterval(timer) };
}
