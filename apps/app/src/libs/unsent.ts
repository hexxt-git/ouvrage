import { TRPCClientError } from "@trpc/client";

const PREFIX = "unsent:";

/**
 * What was written and the server hasn't confirmed yet, so that a reload or a lost connection loses nothing. An
 * entry goes once the server has it. A browser that refuses storage only loses that safety.
 */
export const unsent = {
    read<T>(key: string): T | null {
        try {
            return JSON.parse(localStorage.getItem(PREFIX + key) ?? "null") as T | null;
        } catch {
            return null;
        }
    },
    write(key: string, value: object) {
        try {
            localStorage.setItem(PREFIX + key, JSON.stringify(value));
        } catch {
            return;
        }
    },
    clear(key: string) {
        try {
            localStorage.removeItem(PREFIX + key);
        } catch {
            return;
        }
    },
};

/** What is written in a document's chat and not sent, or was written there for the person to send. */
export const requestKey = (documentId: string) => `request:${documentId}`;

/** The server never answered: the same request can be made again later. */
export const isUnreached = (error: unknown) => error instanceof TRPCClientError && !error.data;

/** The server won't ever take this as it is, unlike a failure or a session that ended. */
export const isRefused = (error: unknown) =>
    error instanceof TRPCClientError && [400, 404, 412, 413].includes(error.data?.httpStatus);

export const RETRY_MS = 4_000;
/** For a mutation that can be repeated: goes on until the server is reached. */
export const untilReached = {
    retry: (_: number, error: unknown) => isUnreached(error),
    retryDelay: RETRY_MS,
};
