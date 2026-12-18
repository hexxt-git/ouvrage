import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { agentConfigured, type DraftEvent, type DraftSection } from "@ouvrage/agent";
import { DOCUMENT_KINDS, documentTitleSchema, LOCALES } from "@ouvrage/shared";
import { logger } from "../logger.js";
import { protectedProcedure, publicProcedure, router } from "../trpc.js";

export type DraftStreamEvent = DraftEvent | { type: "done"; sections: DraftSection[] };

export const agentRouter = router({
    status: publicProcedure.query(() => ({ configured: agentConfigured() })),

    /**
     * Streams a draft while the model writes it. The run lives as long as the subscription: there is
     * no job queue, so closing the stream stops the model.
     */
    draft: protectedProcedure
        .input(
            z.object({
                kind: z.enum(DOCUMENT_KINDS),
                title: documentTitleSchema,
                brief: z.string().max(4000),
                locale: z.enum(LOCALES),
            }),
        )
        .subscription(async function* ({ ctx, input, signal }): AsyncGenerator<DraftStreamEvent> {
            if (!agentConfigured()) {
                throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The agent is not configured." });
            }
            const queue: DraftEvent[] = [];
            let wake: (() => void) | undefined;
            let finished = false;
            let failure: unknown;
            let sections: DraftSection[] = [];

            const run = ctx
                .draft(input, {
                    signal,
                    onEvent: (event) => {
                        queue.push(event);
                        wake?.();
                    },
                })
                .then(
                    (result) => void (sections = result),
                    (error: unknown) => void (failure = error),
                )
                .finally(() => {
                    finished = true;
                    wake?.();
                });

            while (true) {
                while (queue.length) yield queue.shift()!;
                if (finished) break;
                await new Promise<void>((resolve) => (wake = resolve));
                wake = undefined;
            }
            await run;
            if (failure) {
                if (signal?.aborted) return;
                logger.error("agent: draft failed", { error: failure });
                throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The draft failed." });
            }
            yield { type: "done", sections };
        }),
});
