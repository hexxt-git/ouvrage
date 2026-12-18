import type { IncomingHttpHeaders, IncomingMessage } from "node:http";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { DataSource } from "typeorm";
import { z } from "zod";
import { draftDocument } from "@ouvrage/agent";
import { auth } from "./auth.js";
import { AppDataSource } from "./data-source.js";
import { storage, type Storage } from "./providers/storage.js";

export type SessionUser = { id: string; email: string; name: string };

/** Providers travel in the context so tests can hand in stubs; nothing reaches the network then. */
export type Context = {
    db: DataSource;
    session: { user: SessionUser } | null;
    storage: Storage;
    draft: typeof draftDocument;
};

export function toHeaders(raw: IncomingHttpHeaders): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(raw)) {
        if (Array.isArray(value)) for (const item of value) headers.append(key, item);
        else if (value !== undefined) headers.set(key, value);
    }
    return headers;
}

export async function createContext({ req }: { req: IncomingMessage }): Promise<Context> {
    const session = await auth.api.getSession({ headers: toHeaders(req.headers) });
    return {
        db: AppDataSource,
        session: session && { user: session.user },
        storage,
        draft: draftDocument,
    };
}

const t = initTRPC.context<Context>().create({
    transformer: superjson,
    errorFormatter({ shape, error }) {
        return {
            ...shape,
            data: {
                ...shape.data,
                zodError:
                    error.code === "BAD_REQUEST" && error.cause instanceof z.ZodError
                        ? z.flattenError(error.cause)
                        : null,
            },
        };
    },
});

export const router = t.router;
export const publicProcedure = t.procedure;
export const createCallerFactory = t.createCallerFactory;

export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
    if (!ctx.session) throw new TRPCError({ code: "UNAUTHORIZED" });
    return next({ ctx: { ...ctx, session: ctx.session, userId: ctx.session.user.id } });
});
