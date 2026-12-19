import type { Agent } from "@ouvrage/agent";
import type { Locale } from "@ouvrage/shared";
import { runAgent } from "./agent-runs.js";
import { AppDataSource } from "./data-source.js";
import { publish } from "./live.js";
import { logger } from "./logger.js";
import type { Storage } from "./providers/storage.js";
import { inTurn } from "./reading.js";
import { failSilentAudits, settleAudit, stillAuditing } from "./store/audits.js";
import type { Db } from "./store/db.js";
import { memberUserIds } from "./store/organizations.js";

type AuditingContext = { db: Db; agent: Agent; storage: Storage };

export async function auditsChanged(db: Db, organizationId: string) {
    await publish(db, {
        userIds: await memberUserIds(db, organizationId),
        event: { type: "audits.changed", organizationId },
    });
}

const ALIVE_EVERY_MS = 30_000;
/** Several missed beats: the process that was reading is gone. */
const SILENT_SECONDS = 180;

/**
 * Has the agent take the text of the file word for word, then read it for the audit. The rules are applied on every
 * read of the audit, not here. Members hear of the outcome through the live stream.
 */
export async function readAudit(
    ctx: AuditingContext & { organizationId: string },
    audit: { id: string; key: string; name: string; mime: string },
    locale: Locale,
): Promise<boolean> {
    const { db, organizationId } = ctx;
    const alive = setInterval(
        () =>
            void stillAuditing(db, audit.id).catch((error: unknown) =>
                logger.error("auditing: beat missed", { error }),
            ),
        ALIVE_EVERY_MS,
    );
    let settled = false;
    try {
        const outcome = await inTurn(async () => {
            const bytes = await ctx.storage.get(audit.key);
            const file = await runAgent(ctx, "importFile", (agent, options) =>
                agent.importFile({ name: audit.name, mime: audit.mime, bytes, locale }, options),
            );
            const read = await runAgent(ctx, "audit", (agent, options) =>
                agent.audit({ markdown: file.markdown, locale }, options),
            );
            return { file, read };
        });
        settled = await settleAudit(db, audit.id, {
            status: "ready",
            title: outcome.file.title,
            markdown: outcome.file.markdown,
            incomplete: outcome.file.incomplete,
            proposals: outcome.read.facts,
            fields: outcome.read.fields,
        });
    } catch (error) {
        logger.error("auditing: a file could not be audited", { error, auditId: audit.id });
        await settleAudit(db, audit.id, { status: "failed" });
    } finally {
        clearInterval(alive);
    }
    await auditsChanged(db, organizationId);
    return settled;
}

/** Reads on after the request that asked for it has been answered. */
export function auditInBackground(...args: Parameters<typeof readAudit>) {
    void readAudit(...args).catch((error: unknown) =>
        logger.error("auditing: no outcome kept", { error, auditId: args[1].id }),
    );
}

/** Settles the readings a stopped process left, now and every minute. */
export function startAuditing(ctx: Pick<AuditingContext, "db"> = { db: AppDataSource }): { stop(): void } {
    const look = async () => {
        try {
            for (const organizationId of await failSilentAudits(ctx.db, SILENT_SECONDS))
                await auditsChanged(ctx.db, organizationId);
        } catch (error) {
            logger.error("auditing: cut readings not settled", { error });
        }
    };
    void look();
    const timer = setInterval(() => void look(), 60_000);
    return { stop: () => clearInterval(timer) };
}
