import { z } from "zod";
import { LOG_MODULES } from "@ouvrage/shared";
import { logPage } from "../store/logs.js";
import { organizationProcedure, router } from "../trpc.js";

export const logsRouter = router({
    list: organizationProcedure
        .input(
            z.object({
                module: z.enum(LOG_MODULES).optional(),
                search: z.string().trim().max(200).optional(),
                cursor: z
                    .string()
                    .regex(/^\d{1,18}$/)
                    .nullish(),
            }),
        )
        .query(({ ctx, input }) => logPage(ctx.db, ctx.organizationId, input)),
});
