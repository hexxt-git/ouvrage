import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
    answerSchema,
    attachmentSchema,
    FIRST_INTERVIEW,
    KNOWLEDGE_ORIGINS,
    LOCALES,
    REMARK_MAX,
    uploadedSchema,
    type FileRole,
    type FoundAnswer,
    type ImportedDocument,
    type Interview,
    type ListedInterview,
    type SentQuestion,
} from "@ouvrage/shared";
import { importDocument, sortFiles } from "../import.js";
import { interviewFor } from "../interview/desk.js";
import { allInterviews } from "../interview/open.js";
import { decline, keepReply, readSent, reply } from "../interview/sent.js";
import { findProject } from "../store/projects.js";
import { organizationProcedure, router } from "../trpc.js";

const TYPED_MAX = 50_000;
const id = z.string().min(1).max(100);
const locale = z.enum(LOCALES);
const source = attachmentSchema.shape.name.nullish();
const files = z.array(attachmentSchema).min(1).max(20);
const entry = z.object({ origin: z.enum(KNOWLEDGE_ORIGINS), id: z.string().min(1).max(200) });
const value = z.json().refine((value) => JSON.stringify(value).length <= TYPED_MAX);

const projectProcedure = organizationProcedure
    .input(z.object({ projectId: id }))
    .use(async ({ ctx, input: { projectId }, next }) => {
        const project = await findProject(ctx.db, ctx.organizationId, projectId, ctx.samples);
        if (!project) throw new TRPCError({ code: "NOT_FOUND" });
        if (project.archivedAt)
            throw new TRPCError({ code: "CONFLICT", message: "The project is archived." });
        return next({ ctx: { ...ctx, project } });
    });

/**
 * The questions answered before a document is written, an interview for each document a person prepares: the
 * agent's, or in a demo a script's. It is stored from its first answer on, under the id its page gave it. Everything a person answers or types is stored as it comes.
 */
const interviewProcedure = projectProcedure
    .input(
        z.object({ interviewId: z.union([z.literal(FIRST_INTERVIEW), z.uuid()]).default(FIRST_INTERVIEW) }),
    )
    .use(({ ctx, input, next }) => {
        const { email } = ctx.session.user;
        const people = ctx.project.people.filter((person) => person.email !== email);
        const interview = interviewFor(ctx, { ...ctx.project, people }, input.interviewId);
        return next({ ctx: { ...ctx, people, interview } });
    });
const questionProcedure = interviewProcedure.input(z.object({ questionId: id }));
const sentProcedure = projectProcedure.input(z.object({ id }));

export const interviewsRouter = router({
    /** The documents this person is preparing, in every project. */
    open: organizationProcedure.query(({ ctx }): Promise<ListedInterview[]> => allInterviews(ctx)),

    /** One of those this person has open in the project, or a new one. */
    get: interviewProcedure
        .input(z.object({ locale }))
        .query(({ ctx, input }): Promise<Interview> => ctx.interview.read(input.locale)),

    keep: questionProcedure
        .meta({ audit: false })
        .input(z.object({ value, answer: answerSchema.nullable(), source, locale }))
        .mutation(({ ctx, input: { questionId, value, answer, source, locale } }): Promise<Interview> =>
            ctx.interview.keep(questionId, { value, source: source ?? null }, answer, locale),
        ),

    /** Once a corrected answer is closed: the questions that follow from it are found again. */
    rethink: interviewProcedure
        .meta({ audit: false })
        .mutation(({ ctx }): Promise<Interview> => ctx.interview.rethink()),

    answer: questionProcedure
        .meta({ audit: false })
        .input(z.object({ answer: answerSchema, source, locale }))
        .mutation(({ ctx, input: { questionId, answer, source, locale } }): Promise<Interview> =>
            ctx.interview.answer(questionId, answer, source ?? null, locale),
        ),

    skip: questionProcedure
        .meta({ audit: false })
        .mutation(({ ctx, input }): Promise<Interview> => ctx.interview.skip(input.questionId)),

    /** Sends a question to others who work on the project; whoever answers first settles it. */
    assign: questionProcedure
        .meta({ audit: false })
        .input(z.object({ emails: z.array(z.string().min(1).max(320)).min(1).max(50) }))
        .mutation(({ ctx, input: { questionId, emails } }): Promise<Interview> => {
            const people = ctx.people.filter(({ email }) => emails.includes(email));
            if (people.length !== new Set(emails).size) throw new TRPCError({ code: "BAD_REQUEST" });
            return ctx.interview.assign(questionId, people);
        }),

    /** Anything, at any time: an answer, a correction, a requirement nobody asked about, a question. */
    say: interviewProcedure
        .meta({ audit: false })
        .input(z.object({ text: z.string().trim().min(1).max(REMARK_MAX), locale }))
        .mutation(({ ctx, input }): Promise<Interview> => ctx.interview.say(input.text, input.locale)),

    /**
     * Looks for the answer to one question in the person's files, or in one entry of the knowledge base, and leaves it
     * to them to send it.
     */
    look: questionProcedure
        .meta({ audit: false })
        .input(z.union([z.object({ files }), z.object({ entry })]))
        .mutation(({ ctx, input }): Promise<FoundAnswer> =>
            ctx.interview.look(input.questionId, "entry" in input ? input.entry : input.files),
        ),

    /** Answers what it can from the person's files. */
    attach: interviewProcedure
        .meta({ audit: false })
        .input(z.object({ files, locale }))
        .mutation(({ ctx, input }): Promise<Interview> => ctx.interview.attach(input.files, input.locale)),

    /** Whether files given before anything else are the document itself or material to write one from. */
    sortFiles: projectProcedure
        .meta({ audit: false })
        .input(
            z.object({
                files: z.array(uploadedSchema).min(1).max(20),
                said: z.string().max(1000),
                locale,
            }),
        )
        .mutation(({ ctx, input: { files, said, locale } }): Promise<FileRole> =>
            ctx.samples.documentStore() ? Promise.resolve("unsure") : sortFiles(ctx, files, said, locale),
        ),

    /** Makes a document of a file as it stands, without any question; null while it is being read: ask again. */
    importFile: projectProcedure
        .meta({ audit: "document.created" })
        .input(z.object({ file: uploadedSchema, locale }))
        .mutation(({ ctx, input: { projectId, file, locale } }): Promise<ImportedDocument | null> => {
            if (ctx.samples.documentStore())
                throw new TRPCError({ code: "PRECONDITION_FAILED", message: "A demo reads no files." });
            return importDocument(ctx, projectId, file, locale);
        }),

    /** Asks for the next question again after the agent failed. */
    resume: interviewProcedure
        .meta({ audit: false })
        .mutation(({ ctx }): Promise<Interview> => ctx.interview.resume()),

    restart: interviewProcedure
        .meta({ audit: false })
        .mutation(({ ctx }): Promise<Interview> => ctx.interview.restart()),

    /** Deletes a document still being prepared, with its answers. Nobody else has seen it: it isn't logged. */
    discard: interviewProcedure
        .meta({ audit: false })
        .mutation(({ ctx }): Promise<void> => ctx.interview.discard()),

    /** The page was left: once there is a draft, it becomes a document as it stands. */
    leave: interviewProcedure
        .meta({ audit: "document.created" })
        .mutation(({ ctx }): Promise<void> => ctx.interview.leave()),

    /** Turns the answers into a document and closes the interview; null while it is being written: ask again. */
    finish: interviewProcedure
        .meta({ audit: "document.created" })
        .mutation(({ ctx }) => ctx.interview.finish()),

    /** A question a colleague sent to this person. */
    sent: sentProcedure.query(({ ctx, input }): Promise<SentQuestion> =>
        readSent(ctx, ctx.project, input.id),
    ),

    keepReply: sentProcedure
        .meta({ audit: false })
        .input(z.object({ value }))
        .mutation(({ ctx, input }): Promise<SentQuestion> =>
            keepReply(ctx, ctx.project, input.id, { value: input.value, source: null }),
        ),

    /** Answers in the colleague's interview, unless someone else has by now: the question then says who. */
    reply: sentProcedure
        .meta({ audit: false })
        .input(z.object({ answer: answerSchema }))
        .mutation(({ ctx, input }): Promise<SentQuestion> => reply(ctx, ctx.project, input.id, input.answer)),

    /** Says one can't answer. */
    decline: sentProcedure
        .meta({ audit: false })
        .mutation(({ ctx, input }): Promise<SentQuestion> => decline(ctx, ctx.project, input.id)),
});
