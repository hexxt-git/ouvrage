import type { IncomingHttpHeaders, IncomingMessage } from "node:http";
import { setTimeout } from "node:timers/promises";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { DataSource } from "typeorm";
import { z } from "zod";
import { agent, type Agent } from "@ouvrage/agent";
import type { LogAction } from "@ouvrage/shared";
import { auth } from "./auth.js";
import { AppDataSource } from "./data-source.js";
import { env } from "./env.js";
import { email, type Email } from "./providers/email.js";
import { storage, type Storage } from "./providers/storage.js";
import { website, type Website } from "./providers/website.js";
import { samplesFor } from "./samples.js";
import { membership } from "./store/organizations.js";

export type SessionUser = { id: string; email: string; name: string; image?: string | null };

/** Providers travel in the context so tests can hand in stubs; nothing reaches the network then. */
export type Context = {
    db: DataSource;
    session: { user: SessionUser; activeOrganizationId?: string | null } | null;
    storage: Storage;
    email: Email;
    website: Website;
    agent: Agent;
};

function toHeaders(raw: IncomingHttpHeaders): Headers {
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
        session: session && {
            user: session.user,
            activeOrganizationId: session.session.activeOrganizationId ?? null,
        },
        storage,
        email,
        website,
        agent,
    };
}

/** Every mutation says which log entry it records with `audit()`, or `false` for none; a test checks. */
type Meta = { audit: LogAction | LogAction[] | false };

const t = initTRPC
    .context<Context>()
    .meta<Meta>()
    .create({
        transformer: superjson,
        // Proxies drop a stream that stays silent (Cloudflare after 100 seconds).
        sse: {
            ping: { enabled: true, intervalMs: 20_000 },
            client: { reconnectAfterInactivityMs: 60_000 },
        },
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
const DEV_DELAY_MS = { min: 100, max: 600 };

/** Queries take a little while in `pnpm dev`, as they would over a network, so loading states show. */
const devDelay = t.middleware(async ({ type, next }) => {
    if (type === "query" && env.NODE_ENV === "development")
        await setTimeout(DEV_DELAY_MS.min + Math.random() * (DEV_DELAY_MS.max - DEV_DELAY_MS.min));
    return next();
});

/** Every procedure is built on this one. */
export const publicProcedure = t.procedure.use(devDelay);
export const createCallerFactory = t.createCallerFactory;

export const protectedProcedure = publicProcedure.use(({ ctx, next }) => {
    if (!ctx.session) throw new TRPCError({ code: "UNAUTHORIZED" });
    return next({ ctx: { ...ctx, session: ctx.session, userId: ctx.session.user.id } });
});

/** The caller works in their session's active workspace, and is still a member of it. */
export const organizationProcedure = protectedProcedure.use(async ({ ctx, next }) => {
    const organizationId = ctx.session.activeOrganizationId;
    if (!organizationId) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "no active workspace" });
    const member = await membership(ctx.db, ctx.userId, organizationId);
    if (!member) throw new TRPCError({ code: "FORBIDDEN" });
    return next({
        ctx: { ...ctx, organizationId, member, samples: samplesFor(member.demo, organizationId) },
    });
});

/** Who may delete a project, or a document in one: whoever created the project, and admins. */
export const mayRemove =
    ({ userId, member }: { userId: string; member: { role: string } }) =>
    (createdById: string | null) =>
        member.role === "admin" || createdById === userId;

export const adminProcedure = organizationProcedure.use(({ ctx, next }) => {
    if (ctx.member.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
    return next();
});
