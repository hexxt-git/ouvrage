import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createDocumentInput } from "@ouvrage/shared";
import { publish } from "../live.js";
import { createDocument, deleteDocument, listDocuments } from "../store/documents.js";
import { protectedProcedure, router } from "../trpc.js";

export const documentsRouter = router({
    list: protectedProcedure.query(({ ctx }) => listDocuments(ctx.db, ctx.userId)),

    create: protectedProcedure.input(createDocumentInput).mutation(({ ctx, input }) =>
        ctx.db.transaction(async (db) => {
            const document = await createDocument(db, ctx.userId, input);
            await publish(db, {
                userIds: [ctx.userId],
                event: { type: "document.created", id: document.id },
            });
            return document;
        }),
    ),

    remove: protectedProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
        ctx.db.transaction(async (db) => {
            if (!(await deleteDocument(db, ctx.userId, input.id))) {
                throw new TRPCError({ code: "NOT_FOUND" });
            }
            await publish(db, { userIds: [ctx.userId], event: { type: "document.deleted", id: input.id } });
        }),
    ),
});
