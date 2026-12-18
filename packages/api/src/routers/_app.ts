import { agentRouter } from "./agent.js";
import { documentsRouter } from "./documents.js";
import { filesRouter } from "./files.js";
import { liveRouter } from "./live.js";
import { logsRouter } from "./logs.js";
import { invitationsRouter, organizationsRouter } from "./organizations.js";
import { overviewRouter } from "./overview.js";
import { projectsRouter } from "./projects.js";
import { protectedProcedure, publicProcedure, router } from "../trpc.js";

export const appRouter = router({
    health: publicProcedure.query(() => ({ ok: true })),
    me: protectedProcedure.query(({ ctx }) => ctx.session.user),
    organizations: organizationsRouter,
    invitations: invitationsRouter,
    overview: overviewRouter,
    projects: projectsRouter,
    documents: documentsRouter,
    logs: logsRouter,
    files: filesRouter,
    live: liveRouter,
    agent: agentRouter,
});

export type AppRouter = typeof appRouter;
