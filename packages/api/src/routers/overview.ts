import type { OverviewData } from "@ouvrage/shared";
import { samples } from "../samples.js";
import { projectCounts } from "../store/projects.js";
import { organizationProcedure, router } from "../trpc.js";

const NOTHING: OverviewData = {
    health: null,
    caught: 0,
    approved: 0,
    documents: 0,
    requirements: 0,
    awaiting: 0,
    issues: [],
};

export const overviewRouter = router({
    /** The workspace's figures and open issues. Only the stored projects' documents are counted so far. */
    get: organizationProcedure.query(async ({ ctx }): Promise<OverviewData> => {
        const { documents } = await projectCounts(ctx.db, ctx.organizationId);
        const figures = samples.overview() ?? NOTHING;
        return { ...figures, documents: figures.documents + documents };
    }),
});
