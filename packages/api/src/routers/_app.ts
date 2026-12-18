import { agentRouter } from "./agent.js";
import { documentsRouter } from "./documents.js";
import { filesRouter } from "./files.js";
import { liveRouter } from "./live.js";
import { protectedProcedure, publicProcedure, router } from "../trpc.js";

export const appRouter = router({
    health: publicProcedure.query(() => ({ ok: true })),
    me: protectedProcedure.query(({ ctx }) => ctx.session.user),
    documents: documentsRouter,
    files: filesRouter,
    live: liveRouter,
    agent: agentRouter,
});

export type AppRouter = typeof appRouter;
