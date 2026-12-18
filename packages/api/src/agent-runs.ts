import { TRPCError } from "@trpc/server";
import type { Agent, RunOptions } from "@ouvrage/agent";
import { logger } from "./logger.js";
import type { Db } from "./store/db.js";
import { addAgentRun } from "./store/agent-runs.js";

type Purpose = Exclude<keyof Agent, "configured">;

/**
 * Runs the agent for a workspace, or before there is one: refuses when it is off, and records what every call to the model cost. All use of the agent goes through here.
 */
export async function runAgent<T>(
    { db, agent, organizationId }: { db: Db; agent: Agent; organizationId: string | null },
    purpose: Purpose,
    run: (agent: Agent, options: Pick<RunOptions, "onUsage">) => Promise<T>,
): Promise<T> {
    if (!agent.configured())
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The agent is not configured." });
    const recorded: Promise<unknown>[] = [];
    try {
        return await run(agent, {
            onUsage: (usage) =>
                void recorded.push(
                    addAgentRun(db, { organizationId, purpose, ...usage }).catch((error: unknown) =>
                        logger.error("agent: usage not recorded", { error }),
                    ),
                ),
        });
    } finally {
        await Promise.all(recorded);
    }
}
