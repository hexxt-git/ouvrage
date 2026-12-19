import { agentRouter } from "./agent.js";
import { auditsRouter } from "./audits.js";
import { documentsRouter } from "./documents.js";
import { filesRouter } from "./files.js";
import { interviewsRouter } from "./interviews.js";
import { liveRouter } from "./live.js";
import { knowledgeRouter } from "./knowledge.js";
import { logsRouter } from "./logs.js";
import { invitationsRouter, organizationsRouter } from "./organizations.js";
import { overviewRouter } from "./overview.js";
import { projectsRouter } from "./projects.js";
import { questionsRouter } from "./questions.js";
import { researchRouter } from "./research.js";
import { tagsRouter } from "./tags.js";
import { protectedProcedure, publicProcedure, router } from "../trpc.js";

export const appRouter = router({
    health: publicProcedure.query(() => ({ ok: true })),
    me: protectedProcedure.query(({ ctx }) => ctx.session.user),
    organizations: organizationsRouter,
    invitations: invitationsRouter,
    research: researchRouter,
    overview: overviewRouter,
    projects: projectsRouter,
    documents: documentsRouter,
    interviews: interviewsRouter,
    questions: questionsRouter,
    knowledge: knowledgeRouter,
    audits: auditsRouter,
    logs: logsRouter,
    tags: tagsRouter,
    files: filesRouter,
    live: liveRouter,
    agent: agentRouter,
});

export type AppRouter = typeof appRouter;
