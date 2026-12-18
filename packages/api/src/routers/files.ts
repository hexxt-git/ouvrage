import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../trpc.js";

export const FILE_MAX_BYTES = 25 * 1024 * 1024;
const LINK_SECONDS = 5 * 60;

const keyPrefix = (userId: string) => `users/${userId}/`;

export const filesRouter = router({
    /** The browser uploads straight to storage with the returned link; the server never holds the bytes. */
    createUpload: protectedProcedure
        .meta({ audit: false })
        .input(
            z.object({
                name: z.string().trim().min(1).max(200),
                contentType: z.string().min(1).max(200),
                size: z.number().int().positive().max(FILE_MAX_BYTES),
            }),
        )
        .mutation(async ({ ctx, input }) => {
            const safeName = input.name.replace(/[^\w.-]+/g, "_");
            const key = `${keyPrefix(ctx.userId)}${randomUUID()}/${safeName}`;
            const url = await ctx.storage.uploadUrl(key, input.contentType, LINK_SECONDS);
            return { key, url };
        }),

    downloadUrl: protectedProcedure
        .input(z.object({ key: z.string().min(1).max(500) }))
        .query(async ({ ctx, input }) => {
            if (!input.key.startsWith(keyPrefix(ctx.userId)) || input.key.includes("..")) {
                throw new TRPCError({ code: "NOT_FOUND" });
            }
            if (!(await ctx.storage.exists(input.key))) throw new TRPCError({ code: "NOT_FOUND" });
            return { url: await ctx.storage.downloadUrl(input.key, LINK_SECONDS) };
        }),
});
