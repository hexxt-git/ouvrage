import type { OverviewData } from "@ouvrage/shared";
import { samples } from "../samples.js";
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
    /** The workspace's figures and open issues: none until documents are stored, samples aside. */
    get: organizationProcedure.query((): OverviewData => samples.overview() ?? NOTHING),
});
