import { EventEmitter } from "node:events";
import pg from "pg";
import type { LiveEnvelope } from "@ouvrage/shared";
import type { Db } from "./store/db.js";
import { logger } from "./logger.js";

/**
 * Live updates go through Postgres: a write publishes with NOTIFY (delivered on commit, so a rolled
 * back transaction announces nothing) and every server process LISTENs and fans out to its own
 * subscribers. Any number of server instances stay in step without another service.
 */
export const LIVE_CHANNEL = "ouvrage_live";

/** Every envelope this process receives; subscriptions filter it per user. */
export const liveBus = new EventEmitter();
liveBus.setMaxListeners(0);

const USERS_PER_NOTIFY = 100;

/** NOTIFY payloads are capped at 8000 bytes: events carry ids, never rows, and a long list of users is split. */
export async function publish(db: Db, { userIds, event }: LiveEnvelope) {
    for (let at = 0; at < userIds.length; at += USERS_PER_NOTIFY) {
        const envelope: LiveEnvelope = { userIds: userIds.slice(at, at + USERS_PER_NOTIFY), event };
        await db.query("SELECT pg_notify($1, $2)", [LIVE_CHANNEL, JSON.stringify(envelope)]);
    }
}

export type LiveListener = { stop(): Promise<void> };

/** One dedicated connection per process, reconnecting with backoff. */
export function startLiveListener(connectionString: string): LiveListener {
    let client: pg.Client | null = null;
    let stopped = false;
    let retry: NodeJS.Timeout | undefined;
    let delay = 500;

    const connect = async () => {
        const next = new pg.Client({ connectionString });
        client = next;
        next.on("notification", (message) => {
            if (message.channel !== LIVE_CHANNEL || !message.payload) return;
            try {
                liveBus.emit("envelope", JSON.parse(message.payload) as LiveEnvelope);
            } catch (error) {
                logger.error("live: bad payload", { error });
            }
        });
        next.on("error", (error) => {
            logger.error("live: listener connection failed", { error });
            reconnect();
        });
        try {
            await next.connect();
            await next.query(`LISTEN ${LIVE_CHANNEL}`);
            delay = 500;
            logger.info("live: listening");
        } catch (error) {
            logger.error("live: could not listen", { error });
            reconnect();
        }
    };

    const reconnect = () => {
        if (stopped || retry) return;
        const old = client;
        client = null;
        void old?.end().catch(() => {});
        retry = setTimeout(() => {
            retry = undefined;
            void connect();
        }, delay);
        delay = Math.min(delay * 2, 30_000);
    };

    void connect();

    return {
        async stop() {
            stopped = true;
            clearTimeout(retry);
            await client?.end().catch(() => {});
        },
    };
}
