import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
    answerSchema,
    attachmentSchema,
    KNOWLEDGE_ORIGINS,
    type DocumentQuestion,
    type FoundAnswer,
} from "@ouvrage/shared";
import { documentQuestions, questionsOf } from "../interview/questions.js";
import { findDocument } from "../store/documents.js";
import { findProject } from "../store/projects.js";
import { organizationProcedure, router } from "../trpc.js";

const TYPED_MAX = 50_000;
const id = z.string().min(1).max(100);
const source = attachmentSchema.shape.name.nullish();
const value = z.json().refine((value) => JSON.stringify(value).length <= TYPED_MAX);

/** One question of a stored document. The samples of a demo have none. */
const questionProcedure = organizationProcedure
    .input(z.object({ documentId: z.uuid(), questionId: id }))
    .use(async ({ ctx, input: { documentId }, next }) => {
        const document = await findDocument(ctx.db, ctx.organizationId, documentId);
        const project =
            document && (await findProject(ctx.db, ctx.organizationId, document.project.id, ctx.samples));
        if (!project) throw new TRPCError({ code: "NOT_FOUND" });
        if (project.archivedAt)
            throw new TRPCError({ code: "CONFLICT", message: "The project is archived." });
        const people = project.people.filter(({ email }) => email !== ctx.session.user.email);
        return next({ ctx: { ...ctx, people, questions: questionsOf(ctx, project, document) } });
    });

/** What is still to be found out for documents that are already written. Everyone in the workspace sees the same list. */
export const questionsRouter = router({
    list: organizationProcedure
        .input(z.object({ documentId: id }))
        .query(async ({ ctx, input: { documentId } }): Promise<DocumentQuestion[]> => {
            if (!z.uuid().safeParse(documentId).success) return [];
            const document = await findDocument(ctx.db, ctx.organizationId, documentId);
            if (!document && ctx.member.demo) return [];
            if (!document) throw new TRPCError({ code: "NOT_FOUND" });
            return documentQuestions(ctx, document.project.id, documentId);
        }),

    keep: questionProcedure
        .meta({ audit: false })
        .input(z.object({ value, source }))
        .mutation(({ ctx, input: { questionId, value, source } }): Promise<DocumentQuestion[]> =>
            ctx.questions.keep(questionId, { value, source: source ?? null }),
        ),

    answer: questionProcedure
        .meta({ audit: false })
        .input(z.object({ answer: answerSchema, source }))
        .mutation(({ ctx, input: { questionId, answer, source } }): Promise<DocumentQuestion[]> =>
            ctx.questions.answer(questionId, answer, source ?? null),
        ),

    drop: questionProcedure
        .meta({ audit: false })
        .mutation(({ ctx, input }): Promise<DocumentQuestion[]> => ctx.questions.drop(input.questionId)),

    /** Sends it to others who work on the project; whoever answers first settles it. */
    send: questionProcedure
        .meta({ audit: false })
        .input(z.object({ emails: z.array(z.string().min(1).max(320)).min(1).max(50) }))
        .mutation(({ ctx, input: { questionId, emails } }): Promise<DocumentQuestion[]> => {
            const people = ctx.people.filter(({ email }) => emails.includes(email));
            if (people.length !== new Set(emails).size) throw new TRPCError({ code: "BAD_REQUEST" });
            return ctx.questions.send(questionId, people);
        }),

    /** Looks for its answer in files, or in one entry of the knowledge base, and leaves it to the person to send. */
    look: questionProcedure
        .meta({ audit: false })
        .input(
            z.union([
                z.object({ files: z.array(attachmentSchema).min(1).max(20) }),
                z.object({
                    entry: z.object({ origin: z.enum(KNOWLEDGE_ORIGINS), id: z.string().min(1).max(200) }),
                }),
            ]),
        )
        .mutation(({ ctx, input }): Promise<FoundAnswer> =>
            ctx.questions.look(input.questionId, "entry" in input ? input.entry : input.files),
        ),
});
