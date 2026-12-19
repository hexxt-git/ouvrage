import type { DataSource } from "typeorm";
import { agent, type Agent } from "@ouvrage/agent";
import { runAgent } from "./agent-runs.js";
import { background } from "./background.js";
import { AppDataSource } from "./data-source.js";
import { detailsFor } from "./details.js";
import { changedSections, languageOf, openIn, readText, reconcile } from "./issues.js";
import { logger } from "./logger.js";
import { samplesFor } from "./samples.js";
import type { Db } from "./store/db.js";
import { documentTexts } from "./store/documents.js";
import { documentIssues, storeIssues } from "./store/issues.js";
import {
    claimReview,
    dueReviews,
    lockReviewed,
    postponeReview,
    setReviewDue,
    settleReview,
    type Claim,
} from "./store/reviews.js";
import { tellDocument, tellProjects } from "./tell.js";

/**
 * Has the review read a document once its text has rested. Call it in the transaction of every change of the text;
 * `soon` is for a fresh draft, or a document somebody waits for. Nothing happens when its text was already read.
 */
export const scheduleReview = (db: Db, documentId: string, { soon = false }: { soon?: boolean } = {}) =>
    setReviewDue(db, documentId, soon);

type Reader = { db: DataSource; agent: Agent };

const AT_MOST_MS = 5 * 60_000;

async function read({ db, agent }: Reader, { document, runner }: Claim, stop?: AbortSignal) {
    const { id, organizationId, projectId, title, kind, markdown, revision, reviewedText, details, client } =
        document;
    await tellDocument(db, organizationId, id);
    const texts = await documentTexts(db, organizationId, id);
    const others = texts.filter(({ project }) => project.id === projectId);
    const known = await documentIssues(db, id);
    const about = await background(
        {
            db,
            organizationId,
            samples: samplesFor(false, organizationId),
        },
        projectId,
        languageOf(markdown),
        id,
    );
    const late = AbortSignal.timeout(AT_MOST_MS);
    const found = await runAgent({ db, agent, organizationId }, "review", (agent, options) =>
        agent.review(
            {
                ...about,
                document: { title, kind, markdown, details: detailsFor(kind, details, client) },
                changed: changedSections(reviewedText, markdown),
                missing: openIn(markdown, known)
                    .filter(({ quote }) => !quote)
                    .map(({ section, summary }) => ({ section, summary })),
                others: others.map(({ id, title, kind, markdown }) => ({ id, title, kind, markdown })),
                dismissed: known
                    .filter(({ dismissed }) => dismissed)
                    .map(({ category, quote, section, summary }) => ({ category, quote, section, summary })),
            },
            { ...options, signal: stop ? AbortSignal.any([stop, late]) : late },
        ),
    );
    stop?.throwIfAborted();
    await runner.manager.transaction(async (tx) => {
        const now = await lockReviewed(tx, id);
        if (!now || now.status === "approved") return;
        const changes = reconcile({
            text: readText(now.markdown),
            stored: await documentIssues(tx, id),
            found,
            others: new Map(others.map((other) => [other.id, readText(other.markdown)])),
        });
        await storeIssues(tx, id, changes);
        await settleReview(tx, id, revision, markdown);
        if (changes.added.length || changes.changed.length || changes.gone.length)
            await tellProjects(tx, organizationId);
    });
}

/**
 * Reads the document that has waited longest, if one is due and no other process is at it. Answers false when there
 * was none, or when it failed: it is then tried again later. A process that stops loses its claim, and nothing else.
 */
export async function reviewNext(reader: Reader, stop?: AbortSignal): Promise<boolean> {
    const { db, agent } = reader;
    if (!agent.configured()) return false;
    for (const id of await dueReviews(db)) {
        const claim = await claimReview(db, id);
        if (!claim) continue;
        const { organizationId, revision } = claim.document;
        let done = false;
        try {
            await read(reader, claim, stop);
            done = true;
        } catch (error) {
            if (!stop?.aborted) {
                logger.error("agent: the review failed", { error, documentId: id });
                await postponeReview(claim.runner.manager, id, revision).catch(() => {});
            }
        } finally {
            await claim.release().catch(() => {});
        }
        await tellDocument(db, organizationId, id);
        return done;
    }
    return false;
}

const LOOK_EVERY_MS = 10_000;
const AT_ONCE = 3;
const STOP_WITHIN_MS = 3_000;

export type Reviewer = { stop(): Promise<void> };

let look: (() => void) | undefined;

/** Has this process look for documents to read at once, for one somebody waits for. */
export const wakeReviewer = () => look?.();

/** Looks for documents to read every few seconds, for as long as the process runs. */
export function startReviewer(reader: Reader = { db: AppDataSource, agent }): Reviewer {
    const stopping = new AbortController();
    const running = new Set<Promise<void>>();
    const work = async () => {
        while (!stopping.signal.aborted && (await reviewNext(reader, stopping.signal)));
    };
    const start = () => {
        if (running.size >= AT_ONCE) return;
        const job: Promise<void> = work()
            .catch((error: unknown) => logger.error("agent: could not look for reviews", { error }))
            .finally(() => running.delete(job));
        running.add(job);
    };
    const timer = setInterval(start, LOOK_EVERY_MS);
    look = start;
    return {
        async stop() {
            clearInterval(timer);
            if (look === start) look = undefined;
            stopping.abort();
            await Promise.race([
                Promise.allSettled(running),
                new Promise((resolve) => setTimeout(resolve, STOP_WITHIN_MS).unref()),
            ]);
        },
    };
}
