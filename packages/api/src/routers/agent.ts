import { agentConfigured } from "@ouvrage/agent";
import { publicProcedure, router } from "../trpc.js";

export const agentRouter = router({
    status: publicProcedure.query(() => ({ configured: agentConfigured() })),
});
