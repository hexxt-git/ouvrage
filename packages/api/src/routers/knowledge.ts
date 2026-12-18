import { TRPCError } from "@trpc/server";
import type { DataSource } from "typeorm";
import { z } from "zod";
import { entries, entry } from "@ouvrage/knowledge";
import {
    KNOWLEDGE_AREAS,
    LOCALES,
    NOTE_MAX,
    noteSchema,
    SOURCE_PROJECTS_MAX,
    SOURCE_TITLE_MAX,
    uploadedSchema,
    type LogAction,
    type SourceDetails,
    type SourceStatus,
    type SourceSummary,
} from "@ouvrage/shared";
import { audit } from "../audit.js";
import { searchKnowledge } from "../library.js";
import { logger } from "../logger.js";
import { checkUpload, readInBackground, sourcesChanged } from "../reading.js";
import type { Db } from "../store/db.js";
import { findProject } from "../store/projects.js";
import {
    deleteSource,
    findSource,
    insertSource,
    librarySourcePage,
    librarySources,
    projectSources,
    startReadingSource,
    tagSource,
    updateSource,
    type ListedSource,
} from "../store/sources.js";
import type { Samples } from "../samples.js";
import { organizationProcedure, router, type SessionUser } from "../trpc.js";

const LINK_SECONDS = 5 * 60;
const PAGE_SIZE = 30;
const locale = z.enum(LOCALES);
const id = z.string().min(1).max(100);
/** The projects something is tagged with. */
const projectIds = z
    .array(id)
    .max(SOURCE_PROJECTS_MAX)
    .transform((ids) => [...new Set(ids)]);

/**
 * What the caller may do with a source: rename or remove it and change a note, as who added it or an admin; have a
 * file read that isn't. Anyone may tag one with projects.
 */
type Listed = SourceSummary & { canChange: boolean; canRead: boolean; canTag: boolean };

type Caller = { userId: string; member: { role: string; demo: boolean }; samples: Samples };

const mayChange = ({ userId, member }: Caller, createdById: string | null) =>
    member.role === "admin" || createdById === userId;

const UNREAD: SourceStatus[] = ["failed", "unread"];

const summaryOf = (source: SourceSummary): SourceSummary => ({
    id: source.id,
    title: source.title,
    file: source.file,
    summary: source.summary,
    status: source.status,
    projects: source.projects,
    addedBy: source.addedBy,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
});

const listed = (caller: Caller, source: ListedSource): Listed => ({
    ...summaryOf(source),
    projects: [
        ...source.projects,
        ...[...caller.samples.projects(), ...caller.samples.projects(true)].flatMap(({ id, name }) =>
            source.projectIds.includes(id) ? { id, name } : [],
        ),
    ],
    canChange: mayChange(caller, source.createdById),
    canRead: !caller.member.demo && UNREAD.includes(source.status),
    canTag: true,
});

const samplesOf = (samples: Samples, projectId: string | undefined) =>
    samples.sources().filter(({ projects }) => !projectId || projects.some(({ id }) => id === projectId));

const sampled = (source: SourceDetails): Listed => ({
    ...summaryOf(source),
    canChange: false,
    canRead: false,
    canTag: false,
});

/** Changes the library, records it and tells the members, or none of it. */
const change = <T>(
    {
        db,
        organizationId,
        session,
    }: { db: DataSource; organizationId: string; session: { user: SessionUser } },
    action: LogAction,
    subject: string,
    act: (tx: Db) => Promise<T>,
) =>
    db.transaction(async (tx) => {
        const result = await act(tx);
        await audit(tx, { organizationId, actor: session.user, action, subject });
        await sourcesChanged(tx, organizationId);
        return result;
    });

/** Takes the projects to tag something with: refused for one the workspace doesn't have. */
const taggingProcedure = organizationProcedure
    .input(z.object({ projectIds: projectIds.default([]) }))
    .use(async ({ ctx, input, next }) => {
        const { name, email } = ctx.session.user;
        const found = await Promise.all(
            input.projectIds.map((id) =>
                findProject(ctx.db, ctx.organizationId, id, { name, email }, ctx.samples),
            ),
        );
        if (found.includes(null)) throw new TRPCError({ code: "NOT_FOUND" });
        return next();
    });

/** One of the workspace's own sources, which the caller may change. */
const changingProcedure = organizationProcedure.input(z.object({ id })).use(async ({ ctx, input, next }) => {
    const source = await findSource(ctx.db, ctx.organizationId, input.id);
    if (!source) throw new TRPCError({ code: "NOT_FOUND" });
    if (!mayChange(ctx, source.createdById)) throw new TRPCError({ code: "FORBIDDEN" });
    return next({ ctx: { ...ctx, source } });
});

export const knowledgeRouter = router({
    /** A page of the entries built into Ouvrage, without their text, and how many there are in each area. */
    entries: organizationProcedure
        .input(
            z.object({
                locale,
                area: z.enum(KNOWLEDGE_AREAS).optional(),
                cursor: z.number().int().min(0).nullish(),
            }),
        )
        .query(({ input }) => {
            const all = entries(input.locale);
            const listed = input.area ? all.filter(({ area }) => area === input.area) : all;
            const start = input.cursor ?? 0;
            const end = start + PAGE_SIZE;
            return {
                entries: listed.slice(start, end),
                next: end < listed.length ? end : null,
                total: all.length,
                counts: Object.fromEntries(
                    KNOWLEDGE_AREAS.map((item) => [item, all.filter(({ area }) => area === item).length]),
                ) as Record<(typeof KNOWLEDGE_AREAS)[number], number>,
            };
        }),

    entry: organizationProcedure.input(z.object({ id: z.string().max(200), locale })).query(({ input }) => {
        const found = entry(input.locale, input.id);
        if (!found) throw new TRPCError({ code: "NOT_FOUND" });
        return found;
    }),

    /**
     * A page of the company's own knowledge base, the newest first; samples come after the last. With a project, only
     * what is tagged with it, and its name.
     */
    sources: organizationProcedure
        .input(z.object({ projectId: id.optional(), cursor: z.uuid().nullish() }))
        .query(async ({ ctx, input: { projectId, cursor } }) => {
            const { name, email } = ctx.session.user;
            const [page, project] = await Promise.all([
                librarySourcePage(ctx.db, ctx.organizationId, { projectId, cursor, limit: PAGE_SIZE }),
                projectId
                    ? findProject(ctx.db, ctx.organizationId, projectId, { name, email }, ctx.samples)
                    : null,
            ]);
            const samples = samplesOf(ctx.samples, projectId).map(sampled);
            return {
                entries: [
                    ...page.entries.map((source) => listed(ctx, source)),
                    ...(page.next ? [] : samples),
                ],
                next: page.next,
                total: page.total + samples.length,
                project: project && { id: project.id, name: project.name },
            };
        }),

    /** What is tagged with a project, and how much else the knowledge base holds. */
    ofProject: organizationProcedure.input(z.object({ projectId: id })).query(async ({ ctx, input }) => {
        const [own, library] = await Promise.all([
            projectSources(ctx.db, ctx.organizationId, input.projectId),
            librarySources(ctx.db, ctx.organizationId),
        ]);
        const samples = samplesOf(ctx.samples, input.projectId);
        return {
            others: library.length - own.length + ctx.samples.sources().length - samples.length,
            sources: [...own.map((source) => listed(ctx, source)), ...samples.map(sampled)],
        };
    }),

    source: organizationProcedure.input(z.object({ id })).query(async ({ ctx, input }) => {
        const sample = ctx.samples.source(input.id);
        const stored = sample ? null : await findSource(ctx.db, ctx.organizationId, input.id);
        const found = sample ?? stored;
        if (!found) throw new TRPCError({ code: "NOT_FOUND" });
        return {
            ...(stored ? listed(ctx, stored) : sampled(found)),
            markdown: found.markdown,
            /** Whether the file itself can be opened. */
            stored: Boolean(stored?.key),
        };
    }),

    /** A link to the file a source was read from, good for a few minutes. */
    file: organizationProcedure.input(z.object({ id })).query(async ({ ctx, input }) => {
        const found = await findSource(ctx.db, ctx.organizationId, input.id);
        if (!found?.file || !found.key) throw new TRPCError({ code: "NOT_FOUND" });
        return { url: await ctx.storage.downloadUrl(found.key, LINK_SECONDS, found.file) };
    }),

    search: organizationProcedure
        .input(z.object({ query: z.string().trim().min(1).max(200), locale }))
        .query(async ({ ctx, input }) => {
            const samples = ctx.samples.sources();
            const { company, ouvrage } = await searchKnowledge(
                { ...ctx, samples },
                input.locale,
                input.query,
            );
            return {
                company: company.map(({ item, ...match }) => {
                    const sample = ctx.samples.source(item.id);
                    return { ...match, item: sample ? sampled(sample) : listed(ctx, item) };
                }),
                ouvrage,
            };
        }),

    /** Takes a file already uploaded. It is read once this has answered. */
    addFile: taggingProcedure
        .meta({ audit: "knowledge.added" })
        .input(z.object({ file: uploadedSchema, locale }))
        .mutation(async ({ ctx, input }) => {
            const file = await checkUpload(ctx, input.file);
            const title = (file.name.replace(/\.[^.]+$/, "").trim() || file.name).slice(0, SOURCE_TITLE_MAX);
            const added = await change(ctx, "knowledge.added", title, (tx) =>
                insertSource(tx, {
                    organizationId: ctx.organizationId,
                    createdById: ctx.userId,
                    projectIds: input.projectIds,
                    title,
                    file,
                    status: ctx.member.demo ? "unread" : "reading",
                    markdown: "",
                }),
            );
            if (!ctx.member.demo) readInBackground(ctx, added, input.locale);
            return { id: added };
        }),

    addNote: taggingProcedure
        .meta({ audit: "knowledge.added" })
        .input(noteSchema)
        .mutation(async ({ ctx, input: { projectIds, title, markdown } }) => ({
            id: await change(ctx, "knowledge.added", title, (tx) =>
                insertSource(tx, {
                    organizationId: ctx.organizationId,
                    createdById: ctx.userId,
                    projectIds,
                    title,
                    file: null,
                    status: "ready",
                    markdown,
                }),
            ),
        })),

    /** Renames a file or a note. `markdown` is a note's new text: what was read in a file stays as it is. */
    update: changingProcedure
        .meta({ audit: "knowledge.edited" })
        .input(
            z.object({
                title: z.string().trim().min(1).max(SOURCE_TITLE_MAX),
                markdown: z.string().trim().min(1).max(NOTE_MAX).optional(),
            }),
        )
        .mutation(async ({ ctx, input: { id, title, markdown } }) => {
            const { source } = ctx;
            if (source.file && markdown !== undefined) throw new TRPCError({ code: "BAD_REQUEST" });
            if (title === source.title && (markdown === undefined || markdown === source.markdown)) return;
            await change(ctx, "knowledge.edited", title, (tx) =>
                updateSource(tx, ctx.organizationId, id, { title, markdown }),
            );
        }),

    /** Replaces the projects something is tagged with. */
    tag: taggingProcedure
        .meta({ audit: "knowledge.edited" })
        .input(z.object({ id }))
        .mutation(async ({ ctx, input: { id, projectIds } }) => {
            const source = await findSource(ctx.db, ctx.organizationId, id);
            if (!source) throw new TRPCError({ code: "NOT_FOUND" });
            if (
                projectIds.length === source.projectIds.length &&
                projectIds.every((id) => source.projectIds.includes(id))
            )
                return;
            await change(ctx, "knowledge.edited", source.title, (tx) =>
                tagSource(tx, ctx.organizationId, id, projectIds),
            );
        }),

    /** Reads a file again after a failure, or for the first time once the workspace is no demo any more. */
    readAgain: organizationProcedure
        .meta({ audit: false })
        .input(z.object({ id, locale }))
        .mutation(async ({ ctx, input: { id, locale } }) => {
            const source = await findSource(ctx.db, ctx.organizationId, id);
            if (!source?.key) throw new TRPCError({ code: "NOT_FOUND" });
            if (ctx.member.demo)
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: "Files aren't read in a demo workspace.",
                });
            if (!(await startReadingSource(ctx.db, id, UNREAD))) return;
            await sourcesChanged(ctx.db, ctx.organizationId);
            readInBackground(ctx, id, locale);
        }),

    remove: changingProcedure.meta({ audit: "knowledge.removed" }).mutation(async ({ ctx, input }) => {
        const gone = await change(ctx, "knowledge.removed", ctx.source.title, (tx) =>
            deleteSource(tx, ctx.organizationId, input.id),
        );
        if (gone?.key)
            await ctx.storage
                .remove(gone.key)
                .catch((error: unknown) => logger.error("storage: a file was left behind", { error }));
    }),
});
