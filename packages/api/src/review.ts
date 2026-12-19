import type { DataSource } from "typeorm";
import { agent, type Agent, type IssueChanges } from "@ouvrage/agent";
import type { ReviewIssue } from "@ouvrage/shared";
import { runAgent } from "./agent-runs.js";
import { background } from "./background.js";
import { saidIn } from "./conversation.js";
import { AppDataSource } from "./data-source.js";
import { detailsFor } from "./details.js";
import { preparedFor } from "./interview/prepared.js";
import { changedSections, languageOf, openIn, readText, reconcile } from "./issues.js";
import { logger } from "./logger.js";
import { samplesFor } from "./samples.js";
import type { Db } from "./store/db.js";
import { addNote, projectTexts } from "./store/documents.js";
import { documentIssues, storeIssues } from "./store/issues.js";
import {
    claimReview,
    dueReviews,
    lockReviewed,
    postponeReview,
    REVIEW_REST_MS,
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

/** The issues the agent has to know of: those whose passage is gone come back by themselves if it does. */
export const standing = (markdown: string, issues: ReviewIssue[]) => {
    const open = new Set(openIn(markdown, issues));
    return issues.filter((issue) => issue.dismissed || open.has(issue));
};

/** Takes what the agent made of a document's issues, answering or reading along. False when it is approved, or gone. */
export async function changeIssues(
    tx: Db,
    organizationId: string,
    id: string,
    { found, cleared, note }: IssueChanges,
    others: { id: string; markdown: string }[],
): Promise<boolean> {
    const now = await lockReviewed(tx, id);
    if (!now || now.status === "approved") return false;
    const changes = reconcile({
        text: readText(now.markdown),
        stored: await documentIssues(tx, id),
        found,
        cleared,
        others: new Map(others.map((other) => [other.id, readText(other.markdown)])),
    });
    await storeIssues(tx, id, changes);
    if (note && changes.added.length) await addNote(tx, id, note);
    if (changes.added.length || changes.changed.length || changes.gone.length)
        await tellProjects(tx, organizationId);
    return true;
}

/** The documents someone waits for an answer about, and how many do. */
const answering = new Map<string, number>();
/** Stops the reading under way of a document. */
const readings = new Map<string, AbortController>();

/**
 * Leaves a document to the chat until the function it returns is called: two at once would each find the same things.
 * A reading under way is dropped, and starts over afterwards with what the answer made of the list.
 */
export function holdReview(id: string): () => void {
    answering.set(id, (answering.get(id) ?? 0) + 1);
    readings.get(id)?.abort();
    return () => {
        const left = answering.get(id)! - 1;
        if (left) return void answering.set(id, left);
        answering.delete(id);
        wakeReviewer();
    };
}

async function read({ db, agent }: Reader, { document, runner }: Claim, stop: AbortSignal) {
    const { id, organizationId, projectId, title, kind, markdown, revision } = document;
    const { reviewedText, messages, details, client } = document;
    const changed = changedSections(reviewedText, markdown);
    const others = await projectTexts(db, organizationId, projectId, id);
    const known = await documentIssues(db, id);
    const prepared = await preparedFor(db, organizationId, projectId, id);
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
                changed,
                quick: reviewedText !== null,
                others,
                issues: standing(markdown, known),
                prepared,
                accepted: messages.flatMap(({ edits }) =>
                    edits.filter(({ state }) => state === "accepted").map(({ after }) => after),
                ),
                history: saidIn(messages),
            },
            { ...options, signal: AbortSignal.any([stop, late]) },
        ),
    );
    stop.throwIfAborted();
    await runner.manager.transaction(async (tx) => {
        if (await changeIssues(tx, organizationId, id, found, others))
            await settleReview(tx, id, revision, markdown);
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
        if (answering.has(id)) continue;
        const claim = await claimReview(db, id);
        if (!claim) continue;
        const held = new AbortController();
        if (answering.has(id)) held.abort();
        readings.set(id, held);
        const { organizationId, revision } = claim.document;
        let done = false;
        try {
            await read(reader, claim, stop ? AbortSignal.any([stop, held.signal]) : held.signal);
            done = true;
        } catch (error) {
            // There may be others to read.
            if (held.signal.aborted) done = true;
            else if (!stop?.aborted) {
                logger.error("agent: the review failed", { error, documentId: id });
                await postponeReview(claim.runner.manager, id, revision).catch(() => {});
            }
        } finally {
            readings.delete(id);
            await claim.release().catch(() => {});
        }
        await tellDocument(db, organizationId, id);
        return done;
    }
    return false;
}

const LOOK_EVERY_MS = 10_000;
const AT_ONCE = 6;
const STOP_WITHIN_MS = 3_000;

export type Reviewer = { stop(): Promise<void> };

let look: (() => void) | undefined;

/** Has this process look for documents to read at once, for one somebody waits for. */
export const wakeReviewer = () => look?.();

/** The same once a text that was just changed has rested, if nobody goes on with it. */
export const wakeReviewerLater = () => void setTimeout(wakeReviewer, REVIEW_REST_MS + REST_SPARE_MS).unref();
const REST_SPARE_MS = 100;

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
