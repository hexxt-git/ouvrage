import type { Issue, OverviewData } from "@ouvrage/shared";
import { requirementsIn, scoreOf } from "../issues.js";
import { documentCounts, readTexts } from "../store/documents.js";
import { waitingQuestions } from "../interview/sent.js";
import { projectsAsking } from "../store/interviews.js";
import { issuesCaught, openIssues } from "../store/issues.js";
import { findProject } from "../store/projects.js";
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
        async ({ ctx: { db, organizationId, samples, session } }): Promise<OverviewData> => {
            const sample = samples.overview();
            if (sample) return sample;
            const { email } = session.user;
            const asking = async () => {
                const ids = await projectsAsking(db, organizationId, email);
                const found = await Promise.all(
                    ids.map(async (id) => {
                        const project = await findProject(db, organizationId, id, samples);
                        if (!project || project.archivedAt) return [];
                        if (!project.people.some((person) => person.email === email)) return [];
                        const questions = await waitingQuestions({ db, organizationId }, id, email);
                        return questions
                            .filter(({ mine }) => mine)
                            .map(({ id, prompt, title, from }) => ({
                                id,
                                prompt,
                                title,
                                from,
                                project: { id: project.id, name: project.name },
                            }));
                    }),
                );
                return found.flat();
            };
            const [questions, counts, caught, issues, texts] = await Promise.all([
                asking(),
                documentCounts(db, organizationId),
                issuesCaught(db, organizationId),
                openIssues(db, organizationId),
                readTexts(db, organizationId),
            ]);
            return {
                ...counts,
                caught,
                issues,
                questions,
                health: healthOf(texts, issues),
                requirements: texts.reduce((sum, { markdown }) => sum + requirementsIn(markdown), 0),
            };
        },
    ),
});
