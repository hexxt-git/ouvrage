import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
    answerSchema,
    attachmentSchema,
    KNOWLEDGE_ORIGINS,
    LOCALES,
    type FoundAnswer,
    type Interview,
    type SentQuestion,
} from "@ouvrage/shared";
import { interviewFor } from "../interview/desk.js";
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
        const { name, email } = ctx.session.user;
        const project = await findProject(
            ctx.db,
            ctx.organizationId,
            projectId,
            { name, email },
            ctx.samples,
        );
        if (!project) throw new TRPCError({ code: "NOT_FOUND" });
        if (project.archivedAt)
            throw new TRPCError({ code: "CONFLICT", message: "The project is archived." });
        return next({ ctx: { ...ctx, project } });
    });

/**
 * The questions answered before a document is written, one interview per person and project: the agent's, or in a
 * demo a script's. Everything a person answers or types is stored as it comes.
 */
const interviewProcedure = projectProcedure.use(({ ctx, next }) => {
    const { email } = ctx.session.user;
    const people = ctx.project.people.filter((person) => person.email !== email);
    return next({ ctx: { ...ctx, people, interview: interviewFor(ctx, { ...ctx.project, people }) } });
});
const questionProcedure = interviewProcedure.input(z.object({ questionId: id }));
const sentProcedure = projectProcedure.input(z.object({ id }));

export const interviewsRouter = router({
    /** The one this person has open in the project, or a new one. */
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

    /** Asks for the next question again after the agent failed. */
    resume: interviewProcedure
        .meta({ audit: false })
        .mutation(({ ctx }): Promise<Interview> => ctx.interview.resume()),

    restart: interviewProcedure
        .meta({ audit: false })
        .mutation(({ ctx }): Promise<Interview> => ctx.interview.restart()),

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
