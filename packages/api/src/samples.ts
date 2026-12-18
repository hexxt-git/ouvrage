import type { OverviewData, Project, RecentDocument } from "@ouvrage/shared";
import { sampleDocuments, SAMPLE_OVERVIEW, SAMPLE_PROJECTS } from "@ouvrage/shared/samples";
import { env } from "./env.js";

/**
 * What the routes answer with for features that aren't built yet. Customers never see it: production gets
 * nothing. Drop each one once its feature stores real data.
 */
const shown = () => env.NODE_ENV !== "production";

export const samples = {
    projects: (): Project[] => (shown() ? SAMPLE_PROJECTS : []),
    documents: (): RecentDocument[] => (shown() ? sampleDocuments() : []),
    overview: (): OverviewData | null => (shown() ? SAMPLE_OVERVIEW : null),
};
