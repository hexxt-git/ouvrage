import type { Issue, OverviewData } from "@ouvrage/shared";
import { requirementsIn, scoreOf } from "../issues.js";
import { documentCounts, readTexts } from "../store/documents.js";
import { issuesCaught, openIssues } from "../store/issues.js";
import { organizationProcedure, router } from "../trpc.js";

/**
 * The average of the scores of the documents the review has read: the share of each one's written sections without an
 * open issue. Past scores aren't kept, so how it changed isn't known.
 */
function healthOf(texts: Awaited<ReturnType<typeof readTexts>>, issues: Issue[]): OverviewData["health"] {
    const reviewed = texts.filter((text) => text.reviewed);
    if (!reviewed.length) return null;
    const total = reviewed.reduce(
        (sum, { id, markdown }) =>
            sum +
            scoreOf(
                markdown,
                issues.filter((issue) => issue.document.id === id),
            ),
        0,
    );
    return { score: Math.round((100 * total) / reviewed.length), change: null };
}

export const overviewRouter = router({
    /** The workspace's figures and open issues. */
    get: organizationProcedure.query(
        async ({ ctx: { db, organizationId, samples } }): Promise<OverviewData> => {
            const sample = samples.overview();
            if (sample) return sample;
            const [counts, caught, issues, texts] = await Promise.all([
                documentCounts(db, organizationId),
                issuesCaught(db, organizationId),
                openIssues(db, organizationId),
                readTexts(db, organizationId),
            ]);
            return {
                ...counts,
                caught,
                issues,
                health: healthOf(texts, issues),
                requirements: texts.reduce((sum, { markdown }) => sum + requirementsIn(markdown), 0),
            };
        },
    ),
});
