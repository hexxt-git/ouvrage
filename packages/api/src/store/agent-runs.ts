import type { AgentUsage } from "@ouvrage/agent";
import type { Db } from "./db.js";

export async function addAgentRun(
    db: Db,
    run: AgentUsage & { organizationId: string | null; purpose: string },
) {
    await db.query(
        `INSERT INTO "agent_run" ("organizationId", "purpose", "model", "inputTokens", "outputTokens", "costUsd")
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [run.organizationId, run.purpose, run.model, run.inputTokens, run.outputTokens, run.costUsd],
    );
}
