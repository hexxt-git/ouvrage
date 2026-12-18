import { randomUUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import type { Agent } from "@ouvrage/agent";
import {
    addImageSchema,
    askAssistantSchema,
    dismissIssueSchema,
    documentStatusSchema,
    exportDocumentSchema,
    RECENT_DOCUMENTS,
    restoreVersionSchema,
    saveDocumentSchema,
    settleEditsSchema,
    type AssistantEvent,
    type AssistantMessage,
    type DocumentDetails,
    type DocumentStatus,
    type LogAction,
    type PresetId,
    type ProposedEdit,
    type SavedDocument,
} from "@ouvrage/shared";
import { demoAnswer, inPieces } from "@ouvrage/shared/sample-document";
import { exportDocument } from "@ouvrage/export";
import { runAgent } from "../agent-runs.js";
import { audit } from "../audit.js";
import { background } from "../background.js";
import { publicUrl } from "../env.js";
import { imageShelf, imagesIn, newImage } from "../images.js";
import { openIn } from "../issues.js";
import { logger } from "../logger.js";
import { userPrefix } from "../reading.js";
import { scheduleReview } from "../review.js";
import type { Samples } from "../samples.js";
import type { Db } from "../store/db.js";
import {
    addMessages,
    findDocument,
    findVersion,
    recentDocuments,
    restoreText,
    saveText,
    setDocumentStatus,
    settleProposals,
} from "../store/documents.js";
import { documentIssues, setIssueDismissed } from "../store/issues.js";
import { organizationDetails } from "../store/organizations.js";
import { findProject } from "../store/projects.js";
import { streamed } from "../streamed.js";
import { tellDocument, tellProjects } from "../tell.js";
import { organizationProcedure, router } from "../trpc.js";

function found<T>(answer: T | null | undefined): T {
    if (!answer) throw new TRPCError({ code: "NOT_FOUND" });
    return answer;
}

/** Refuses what the store refused. */
function allowed<T>(answer: T): Exclude<T, "notFound" | "locked"> {
    if (answer === "notFound") throw new TRPCError({ code: "NOT_FOUND" });
    if (answer === "locked")
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The document is approved." });
    return answer as Exclude<T, "notFound" | "locked">;
}

/** The samples' store, when it is one of its documents; every other one is in the database. */
const sampleStore = (samples: Samples, organizationId: string, id: string) => {
    const store = samples.documentStore(organizationId);
    return store?.get(id) && store;
};

async function stored(
    { db, organizationId, agent }: { db: Db; organizationId: string; agent: Agent },
    id: string,
): Promise<DocumentDetails> {
    const document = found(await findDocument(db, organizationId, id));
    return agent.configured() ? document : { ...document, review: null };
}

const pendingAnswer = (
    text: string,
    edits: Pick<ProposedEdit, "section" | "before" | "after" | "image">[],
): AssistantMessage => ({
    id: randomUUID(),
    from: "assistant",
    text,
    quote: null,
    edits: edits.map((edit) => ({ issueId: null, ...edit, id: randomUUID(), state: "pending" })),
});

const LINK_SECONDS = 5 * 60;

const STATUS_ACTIONS = {
    review: "document.submitted",
    approved: "document.approved",
    draft: "document.reopened",
} as const satisfies Record<DocumentStatus, LogAction>;

const PIECE_MS = 45;

/** One of a sample's versions, the last one without an id, with its number counted from the first. */
function versionOf({ versions }: DocumentDetails, versionId = versions[0]?.id) {
    const at = versions.findIndex(({ id }) => id === versionId);
    return at < 0 ? null : { ...versions[at]!, number: versions.length - at };
}

export const documentsRouter = router({
    /** The documents edited last. */
    recent: organizationProcedure.query(async ({ ctx }) =>
        [
            ...(await recentDocuments(ctx.db, ctx.organizationId, RECENT_DOCUMENTS)),
            ...ctx.samples.documents(),
        ].slice(0, RECENT_DOCUMENTS),
    ),

    get: organizationProcedure
        .input(z.object({ id: z.string().min(1).max(100) }))
        .query(
            async ({ ctx, input: { id } }): Promise<DocumentDetails> =>
                ctx.samples.documentStore(ctx.organizationId)?.get(id) ?? (await stored(ctx, id)),
        ),

    /** A person's edits are one entry in the log until a version is kept. */
    save: organizationProcedure
        .meta({ audit: "document.edited" })
        .input(saveDocumentSchema)
        .mutation(async ({ ctx, input }): Promise<SavedDocument> => {
            const sample = sampleStore(ctx.samples, ctx.organizationId, input.id);
            if (sample) {
                const { markdown, revision, updatedAt } = found(sample.save(input.id, input.markdown));
                return { saved: true, markdown, revision, updatedAt };
            }
            return ctx.db.transaction(async (tx) => {
                const { result, changed, began, title, before } = allowed(
                    await saveText(tx, ctx.organizationId, ctx.userId, input),
                );
                if (changed) {
                    await scheduleReview(tx, input.id);
                    await tellDocument(tx, ctx.organizationId, input.id, ctx.userId);
                    const issues = await documentIssues(tx, input.id);
                    if (openIn(before, issues).length !== openIn(result.markdown, issues).length)
                        await tellProjects(tx, ctx.organizationId);
                }
                if (began)
                    await audit(tx, {
                        organizationId: ctx.organizationId,
                        actor: ctx.session.user,
                        action: "document.edited",
                        subject: title,
                    });
                return result;
            });
        }),

    /** Where to upload an image of the text to, and the address to write in it. */
    addImage: organizationProcedure
        .meta({ audit: false })
        .input(addImageSchema)
        .mutation(({ ctx, input }) => newImage(ctx.storage, ctx.organizationId, input.extension)),

    /** `dismissed` false brings the issue back. */
    dismissIssue: organizationProcedure
        .meta({ audit: false })
        .input(dismissIssueSchema)
        .mutation(async ({ ctx, input }) => {
            const sample = sampleStore(ctx.samples, ctx.organizationId, input.id);
            if (sample) return void sample.dismissIssue(input.id, input.issueId, input.dismissed);
            await ctx.db.transaction(async (tx) => {
                found(await setIssueDismissed(tx, ctx.organizationId, input));
                await tellDocument(tx, ctx.organizationId, input.id);
                await tellProjects(tx, ctx.organizationId);
            });
        }),

    /** Remembers what became of the edits the assistant proposed; the text itself comes through `save`. */
    settleEdits: organizationProcedure
        .meta({ audit: false })
        .input(settleEditsSchema)
        .mutation(async ({ ctx, input: { id, edits, state } }) => {
            const sample = sampleStore(ctx.samples, ctx.organizationId, id);
            if (sample) return void sample.settleEdits(id, edits, state);
            found(
                await ctx.db.transaction((tx) => settleProposals(tx, ctx.organizationId, id, edits, state)),
            );
        }),

    setStatus: organizationProcedure
        .meta({ audit: Object.values(STATUS_ACTIONS) })
        .input(documentStatusSchema)
        .mutation(async ({ ctx, input: { id, status } }) => {
            const { organizationId } = ctx;
            const sample = sampleStore(ctx.samples, organizationId, id);
            if (sample) {
                sample.setStatus(id, status);
                return { status };
            }
            await ctx.db.transaction(async (tx) => {
                const changed = allowed(await setDocumentStatus(tx, organizationId, id, status));
                if (!changed) return;
                await audit(tx, {
                    organizationId,
                    actor: ctx.session.user,
                    action: STATUS_ACTIONS[status],
                    subject: changed.title,
                });
                if (status === "review") await scheduleReview(tx, id, { soon: true });
                await tellDocument(tx, organizationId, id);
                await tellProjects(tx, organizationId);
            });
            return { status };
        }),

    restore: organizationProcedure
        .meta({ audit: "document.restored" })
        .input(restoreVersionSchema)
        .mutation(async ({ ctx, input }): Promise<DocumentDetails> => {
            const { organizationId, userId } = ctx;
            const { name, email } = ctx.session.user;
            const sample = sampleStore(ctx.samples, organizationId, input.id);
            if (sample) return found(sample.restore(input.id, input.versionId, { name, email }));
            return ctx.db.transaction(async (tx) => {
                const { title } = allowed(await restoreText(tx, organizationId, userId, input));
                await audit(tx, {
                    organizationId,
                    actor: ctx.session.user,
                    action: "document.restored",
                    subject: title,
                });
                await scheduleReview(tx, input.id);
                await tellDocument(tx, organizationId, input.id);
                await tellProjects(tx, organizationId);
                return stored({ ...ctx, db: tx }, input.id);
            });
        }),

    /**
     * Streams the assistant's answer; the edits it proposes come with the last event. The run lives as long as
     * the stream, and only a finished answer is kept.
     */
    ask: organizationProcedure.input(askAssistantSchema).subscription(async function* ({
        ctx,
        input,
        signal,
    }): AsyncGenerator<AssistantEvent> {
        const sample = sampleStore(ctx.samples, ctx.organizationId, input.id);
        if (sample) {
            const message = found(sample.ask(input));
            for (const text of inPieces(message.text)) {
                await setTimeout(PIECE_MS);
                if (signal?.aborted) return;
                yield { type: "text", text };
            }
            yield { type: "done", message };
            return;
        }
        const document = found(await findDocument(ctx.db, ctx.organizationId, input.id));
        const { text: request, quote, section } = input;
        const keep = async (message: AssistantMessage, suggestions?: string[]) => {
            const asked: AssistantMessage = {
                id: randomUUID(),
                from: "person",
                text: request,
                quote,
                edits: [],
            };
            await addMessages(ctx.db, document.id, [asked, message], suggestions);
            await tellDocument(ctx.db, ctx.organizationId, document.id, ctx.userId);
        };
        if (ctx.member.demo) {
            const { text, edits } = demoAnswer(document, input);
            for (const piece of inPieces(text)) {
                await setTimeout(PIECE_MS);
                if (signal?.aborted) return;
                yield { type: "text", text: piece };
            }
            const message = pendingAnswer(text, edits);
            await keep(message);
            yield { type: "done", message };
            return;
        }
        let answer: Awaited<ReturnType<typeof ctx.agent.assist>>;
        try {
            answer = yield* streamed<AssistantEvent, typeof answer>((emit) =>
                runAgent(ctx, "assist", async (agent, options) =>
                    agent.assist(
                        {
                            ...(await background(ctx, document.project.id, input.locale, document.id)),
                            title: document.title,
                            kind: document.kind,
                            markdown: document.markdown,
                            history: document.messages.map(({ from, text }) => ({ from, text })),
                            request,
                            quote,
                            section,
                            locked: document.status === "approved",
                            images: imageShelf(ctx.storage, ctx.organizationId),
                        },
                        {
                            ...options,
                            signal,
                            onText: (text) => emit({ type: "text", text }),
                            onDraw: () => emit({ type: "drawing" }),
                        },
                    ),
                ),
            );
        } catch (error) {
            if (signal?.aborted) return;
            if (error instanceof TRPCError) throw error;
            logger.error("agent: the assistant failed", { error });
            throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The assistant failed." });
        }
        if (signal?.aborted) return;
        const message = pendingAnswer(answer.text, answer.edits);
        await keep(message, answer.suggestions);
        yield {
            type: "done",
            message,
            ...(answer.suggestions.length && { suggestions: answer.suggestions }),
        };
    }),

    /** Makes a file of the text as it stands, or of an older version, and answers with a link to download it. */
    export: organizationProcedure
        .meta({ audit: "document.exported" })
        .input(exportDocumentSchema)
        .mutation(async ({ ctx, input: { id, format, versionId, locale } }) => {
            const { db, organizationId, samples, storage, userId } = ctx;
            const { name, email } = ctx.session.user;
            const sample = sampleStore(samples, organizationId, id)?.get(id);
            const document = sample ?? found(await findDocument(db, organizationId, id));
            const latest = sample ? versionOf(sample) : await findVersion(db, id);
            const older = !versionId
                ? null
                : found(sample ? versionOf(sample, versionId) : await findVersion(db, id, versionId));
            const changed = latest?.markdown !== document.markdown;
            const [company, project] = await Promise.all([
                organizationDetails(db, organizationId),
                findProject(db, organizationId, document.project.id, { name, email }, samples),
            ]);
            const markdown = older ? older.markdown : document.markdown;
            const file = await exportDocument(
                {
                    title: document.title,
                    kind: document.kind,
                    // Nobody approved the older text as it was.
                    status: older && older.markdown !== document.markdown ? "draft" : document.status,
                    version: older ? older.number : (latest?.number ?? 0) + (changed ? 1 : 0),
                    markdown,
                    images: format === "md" ? new Map() : await imagesIn(storage, organizationId, markdown),
                    origin: publicUrl(),
                    locale,
                    company: company?.name ?? "",
                    project: document.project.name,
                    client: project?.client ?? "",
                    date: older ? older.savedAt : document.updatedAt,
                    preset: (company?.preset ?? null) as PresetId | null,
                },
                format,
            );
            const key = `${userPrefix(userId)}${randomUUID()}/export.${format}`;
            await storage.put(key, file.bytes, file.mime);
            await audit(db, {
                organizationId,
                actor: ctx.session.user,
                action: "document.exported",
                subject: document.title,
            });
            return { name: file.name, url: await storage.downloadUrl(key, LINK_SECONDS, file) };
        }),
});
