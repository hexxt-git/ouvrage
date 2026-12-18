import { randomUUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import type { Agent } from "@ouvrage/agent";
import {
    addImageSchema,
    askAssistantSchema,
    dismissIssueSchema,
    DOCUMENT_STATUSES,
    documentStatusSchema,
    exportDocumentSchema,
    listDocumentsSchema,
    RECENT_DOCUMENTS,
    renameDocumentSchema,
    restoreVersionSchema,
    saveDocumentSchema,
    settleEditsSchema,
    type AssistantEvent,
    type AssistantMessage,
    type DocumentColumn,
    type DocumentDetails,
    type ListDocumentsInput,
    type ListedDocument,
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
import { scheduleReview, wakeReviewer } from "../review.js";
import type { Samples } from "../samples.js";
import type { Db } from "../store/db.js";
import {
    addMessages,
    deleteDocument,
    documentPage,
    findDocument,
    findVersion,
    recentDocuments,
    renameDocument,
    restoreText,
    saveText,
    setDocumentStatus,
    settleProposals,
} from "../store/documents.js";
import { documentIssues, openIssues, setIssueDismissed } from "../store/issues.js";
import { forceReview } from "../store/reviews.js";
import { organizationDetails } from "../store/organizations.js";
import { findProject, isCreator } from "../store/projects.js";
import { streamed } from "../streamed.js";
import { tellDocument, tellProjects } from "../tell.js";
import { mayRemove, organizationProcedure, router } from "../trpc.js";

function found<T>(answer: T | null | undefined): T {
    if (!answer) throw new TRPCError({ code: "NOT_FOUND" });
    return answer;
}

/** Refuses what the store refused. */
function allowed<T>(answer: T): Exclude<T, "notFound" | "locked" | "forbidden"> {
    if (answer === "notFound") throw new TRPCError({ code: "NOT_FOUND" });
    if (answer === "forbidden") throw new TRPCError({ code: "FORBIDDEN" });
    if (answer === "locked")
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The document can't be changed." });
    return answer as Exclude<T, "notFound" | "locked" | "forbidden">;
}

/** The samples' store, when it is one of its documents; every other one is in the database. */
const sampleStore = (samples: Samples, id: string) => {
    const store = samples.documentStore();
    return store?.get(id) && store;
};

/** The samples under the same filters, in the same order. */
function sampleList(
    documents: ListedDocument[],
    { search = "", status, kind, sort, order }: ListDocumentsInput,
) {
    const needle = search.toLowerCase();
    const compare: Record<DocumentColumn, (a: ListedDocument, b: ListedDocument) => number> = {
        title: (a, b) => a.title.localeCompare(b.title),
        project: (a, b) => a.project.name.localeCompare(b.project.name),
        status: (a, b) => DOCUMENT_STATUSES.indexOf(a.status) - DOCUMENT_STATUSES.indexOf(b.status),
        issues: (a, b) => a.issues - b.issues,
        edited: (a, b) => a.updatedAt.getTime() - b.updatedAt.getTime(),
    };
    return documents
        .filter(
            (document) =>
                (!status || document.status === status) &&
                (!kind || document.kind === kind) &&
                `${document.title}\n${document.project.name}`.toLowerCase().includes(needle),
        )
        .sort(
            (a, b) =>
                (order === "asc" ? 1 : -1) * compare[sort](a, b) ||
                b.updatedAt.getTime() - a.updatedAt.getTime(),
        );
}

/** The same to change one: refused once its project is archived. */
const writableSample = (samples: Samples, id: string) => {
    if (samples.document(id)?.archived) allowed("locked");
    return sampleStore(samples, id);
};

async function stored(
    {
        db,
        organizationId,
        agent,
        userId,
        member,
    }: { db: Db; organizationId: string; agent: Agent; userId: string; member: { role: string } },
    id: string,
): Promise<DocumentDetails> {
    const row = found(await findDocument(db, organizationId, id));
    const canRemove =
        !row.archived && (member.role === "admin" || (await isCreator(db, row.project.id, userId)));
    const document = { ...row, canRemove };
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

    /** A page of every document of the workspace, outside archived projects. The samples follow the stored ones. */
    list: organizationProcedure.input(listDocumentsSchema).query(async ({ ctx, input }) => {
        const { db, organizationId, userId, member } = ctx;
        const { name, email } = ctx.session.user;
        const issues = new Map<string, number>();
        for (const { document } of await openIssues(db, organizationId))
            issues.set(document.id, (issues.get(document.id) ?? 0) + 1);
        const page = await documentPage(db, organizationId, input, issues, {
            userId,
            admin: member.role === "admin",
        });
        const samples = sampleList(ctx.samples.listed({ name, email }), input);
        return {
            entries: page.next === null ? [...page.entries, ...samples] : page.entries,
            next: page.next,
            total: page.total + samples.length,
        };
    }),

    get: organizationProcedure
        .input(z.object({ id: z.string().min(1).max(100) }))
        .query(
            async ({ ctx, input: { id } }): Promise<DocumentDetails> =>
                ctx.samples.document(id) ?? (await stored(ctx, id)),
        ),

    /** A person's edits are one entry in the log until a version is kept. */
    save: organizationProcedure
        .meta({ audit: "document.edited" })
        .input(saveDocumentSchema)
        .mutation(async ({ ctx, input }): Promise<SavedDocument> => {
            const sample = writableSample(ctx.samples, input.id);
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

    /** Has the text read now rather than once it has rested, and again if it was read already. */
    check: organizationProcedure
        .meta({ audit: false })
        .input(z.object({ id: z.string().min(1).max(100) }))
        .mutation(async ({ ctx, input: { id } }) => {
            if (writableSample(ctx.samples, id)) return;
            await ctx.db.transaction(async (tx) => {
                allowed(await forceReview(tx, ctx.organizationId, id));
                await tellDocument(tx, ctx.organizationId, id, ctx.userId);
            });
            wakeReviewer();
        }),

    /** `dismissed` false brings the issue back. */
    dismissIssue: organizationProcedure
        .meta({ audit: false })
        .input(dismissIssueSchema)
        .mutation(async ({ ctx, input }) => {
            const sample = writableSample(ctx.samples, input.id);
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
            const sample = writableSample(ctx.samples, id);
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
            const sample = writableSample(ctx.samples, id);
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

    /** Not once it is approved: it has to be reopened first, like its text. */
    rename: organizationProcedure
        .meta({ audit: "document.renamed" })
        .input(renameDocumentSchema)
        .mutation(async ({ ctx, input: { id, title } }) => {
            const { organizationId } = ctx;
            const sample = writableSample(ctx.samples, id);
            if (sample) {
                if (sample.get(id)?.status === "approved") allowed("locked");
                return void sample.rename(id, title);
            }
            await ctx.db.transaction(async (tx) => {
                const { changed } = allowed(await renameDocument(tx, organizationId, id, title));
                if (!changed) return;
                await audit(tx, {
                    organizationId,
                    actor: ctx.session.user,
                    action: "document.renamed",
                    subject: title,
                });
                await tellDocument(tx, organizationId, id);
                await tellProjects(tx, organizationId);
            });
        }),

    /** Deletes it for good, with its versions. A sample can't be. */
    remove: organizationProcedure
        .meta({ audit: "document.removed" })
        .input(z.object({ id: z.string().min(1).max(100) }))
        .mutation(async ({ ctx, input: { id } }) => {
            const { organizationId } = ctx;
            await ctx.db.transaction(async (tx) => {
                const { title } = allowed(await deleteDocument(tx, organizationId, id, mayRemove(ctx)));
                await audit(tx, {
                    organizationId,
                    actor: ctx.session.user,
                    action: "document.removed",
                    subject: title,
                });
                await tellDocument(tx, organizationId, id);
                await tellProjects(tx, organizationId);
            });
        }),

    restore: organizationProcedure
        .meta({ audit: "document.restored" })
        .input(restoreVersionSchema)
        .mutation(async ({ ctx, input }): Promise<DocumentDetails> => {
            const { organizationId, userId } = ctx;
            const { name, email } = ctx.session.user;
            const sample = writableSample(ctx.samples, input.id);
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
        const sample = sampleStore(ctx.samples, input.id);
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
                            locked: document.status === "approved" || Boolean(document.archived),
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
            const sample = sampleStore(samples, id)?.get(id);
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
