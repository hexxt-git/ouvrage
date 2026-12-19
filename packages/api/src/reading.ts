import { TRPCError } from "@trpc/server";
import { agent, type Agent, type ReadFile } from "@ouvrage/agent";
import { readableMime, SOURCE_BYTES_MAX, type Locale } from "@ouvrage/shared";
import { runAgent } from "./agent-runs.js";
import { AppDataSource } from "./data-source.js";
import { publish } from "./live.js";
import { logger } from "./logger.js";
import { storage, type Storage } from "./providers/storage.js";
import type { Db } from "./store/db.js";
import { memberUserIds, organizationDetails } from "./store/organizations.js";
import {
    findSource,
    settleSource,
    startReadingSource,
    stillReading,
    takeSilentSource,
} from "./store/sources.js";

type ReadingContext = { db: Db; agent: Agent; storage: Storage };

/** Where everything a user uploads is stored. */
export const userPrefix = (userId: string) => `users/${userId}/`;
/** Whether a stored file was uploaded by this user. */
export const isOwnKey = (userId: string, key: string) =>
    key.startsWith(userPrefix(userId)) && !key.includes("..");

/** A file the caller uploaded and the agent can read, with the size and type it really has. */
export async function checkUpload(
    { storage, userId }: { storage: Storage; userId: string },
    { key, name }: { key: string; name: string },
): Promise<{ key: string; name: string; mime: string; size: number }> {
    const mime = readableMime(name);
    if (!mime) throw new TRPCError({ code: "BAD_REQUEST", message: "This type of file can't be read." });
    const size = isOwnKey(userId, key) ? await storage.size(key) : null;
    if (size === null) throw new TRPCError({ code: "NOT_FOUND", message: "The file isn't there." });
    if (size > SOURCE_BYTES_MAX) throw new TRPCError({ code: "PAYLOAD_TOO_LARGE" });
    return { key, name, mime, size };
}

export async function sourcesChanged(db: Db, organizationId: string) {
    await publish(db, {
        userIds: await memberUserIds(db, organizationId),
        event: { type: "sources.changed", organizationId },
    });
}

/** Each file being read is held in memory whole. */
const READ_AT_ONCE = 3;
let reading = 0;
const waiting: (() => void)[] = [];

export async function inTurn<T>(read: () => Promise<T>): Promise<T> {
    if (reading < READ_AT_ONCE) reading++;
    else await new Promise<void>((start) => waiting.push(start));
    try {
        return await read();
    } finally {
        const next = waiting.shift();
        if (next) next();
        else reading--;
    }
}

const ALIVE_EVERY_MS = 30_000;
/** Several missed beats: the process that was reading is gone. */
const SILENT_SECONDS = 120;
/** A file that stops the server each time must not stop it for ever. */
const GIVE_UP_SECONDS = 3600;

/**
 * Has the agent read the file of a source, and keeps what it read. Null when it couldn't: the source then says so.
 * A caller that doesn't need the text leaves it running; members hear of it through the live stream. A demo
 * workspace's files are only stored.
 */
export async function readSource(
    ctx: ReadingContext & { organizationId: string },
    id: string,
    locale: Locale,
): Promise<ReadFile | null> {
    const { db, storage, organizationId } = ctx;
    const source = await findSource(db, organizationId, id);
    if (!source?.file || !source.key || !(await startReadingSource(db, id))) return null;
    const { key } = source;
    const { name, mime } = source.file;
    const demo = (await organizationDetails(db, organizationId))?.demo;
    let read: ReadFile | null = null;
    if (!demo) {
        const alive = setInterval(
            () =>
                void stillReading(db, id).catch((error: unknown) =>
                    logger.error("reading: beat missed", { error }),
                ),
            ALIVE_EVERY_MS,
        );
        try {
            read = await inTurn(async () => {
                const bytes = await storage.get(key);
                return runAgent(ctx, "readFile", (agent, options) =>
                    agent.readFile({ name, mime, bytes, locale }, options),
                );
            });
        } catch (error) {
            logger.error("agent: a file could not be read", { error, sourceId: id });
        } finally {
            clearInterval(alive);
        }
    }
    await settleSource(db, id, read ? { status: "ready", ...read } : { status: demo ? "unread" : "failed" });
    await sourcesChanged(db, organizationId);
    return read;
}

/** Reads on after the request that asked for it has been answered. */
export function readInBackground(...args: Parameters<typeof readSource>) {
    void readSource(...args).catch((error: unknown) =>
        logger.error("reading: no outcome kept", { error, sourceId: args[1] }),
    );
}

/** Reads the files whose reading was cut off, whichever process it was in. */
export async function resumeReading(ctx: ReadingContext) {
    for (;;) {
        const cut = await takeSilentSource(ctx.db, SILENT_SECONDS);
        if (!cut) return;
        const { id, organizationId, ageSeconds } = cut;
        if (ageSeconds > GIVE_UP_SECONDS) {
            await settleSource(ctx.db, id, { status: "failed" });
            await sourcesChanged(ctx.db, organizationId);
        }
        // The language of whoever added it isn't stored; it only decides that of the summary.
        else await readSource({ ...ctx, organizationId }, id, "fr");
    }
}

/** Looks for such files now and every minute. Any number of processes can. */
export function startReading(ctx: ReadingContext = { db: AppDataSource, agent, storage }): { stop(): void } {
    let busy = false;
    const look = async () => {
        if (busy) return;
        busy = true;
        await resumeReading(ctx).catch((error: unknown) =>
            logger.error("reading: could not resume", { error }),
        );
        busy = false;
    };
    void look();
    const timer = setInterval(() => void look(), 60_000);
    return { stop: () => clearInterval(timer) };
}
