import { useEffect, useRef, useState } from "react";
import type { Answer, TypedAnswer } from "@ouvrage/shared";
import { isRefused, RETRY_MS, unsent } from "@/libs/unsent";

const SEND_AFTER_MS = 400;

/** What is typed for a question; `answer` is set when it takes the place of one already given. */
export type Kept = TypedAnswer & { answer: Answer | null };
type AllKept = Record<string, Kept>;

const without = (all: AllKept, questionId: string): AllKept =>
    Object.fromEntries(Object.entries(all).filter(([id]) => id !== questionId));

/**
 * Keeps what is typed as it is typed: on this device at once, then on the server, again and again until it has it.
 * What an earlier visit left unsent is sent first.
 */
export function useKeeping(interviewId: string, send: (questionId: string, kept: Kept) => Promise<unknown>) {
    /** Everything typed since the page opened, whether it was sent or not. */
    const [typed, setTyped] = useState<AllKept>(() => unsent.read<AllKept>(interviewId) ?? {});
    const [failing, setFailing] = useState(false);
    const waiting = useRef<Map<string, Kept>>(undefined);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    /** One request at a time, so that an older text never lands after a newer one. */
    const line = useRef<Promise<unknown>>(Promise.resolve());
    const held = useRef(false);
    const gone = useRef(false);

    const store = (change: (all: AllKept) => AllKept) => {
        const all = change(unsent.read<AllKept>(interviewId) ?? {});
        if (Object.keys(all).length) unsent.write(interviewId, all);
        else unsent.clear(interviewId);
    };

    async function sendAll() {
        for (const [questionId, kept] of waiting.current ?? []) {
            if (held.current) return;
            try {
                await send(questionId, kept);
            } catch (error) {
                if (!isRefused(error)) {
                    if (gone.current) return;
                    setFailing(true);
                    clearTimeout(timer.current);
                    timer.current = setTimeout(() => void pumpRef.current(), RETRY_MS);
                    return;
                }
            }
            setFailing(false);
            if (waiting.current!.get(questionId) !== kept) continue;
            waiting.current!.delete(questionId);
            // Another tab may have written something newer.
            store((all) =>
                JSON.stringify(all[questionId]) === JSON.stringify(kept) ? without(all, questionId) : all,
            );
        }
    }
    function pump() {
        clearTimeout(timer.current);
        line.current = line.current.then(sendAll);
        return line.current;
    }
    const pumpRef = useRef(pump);
    useEffect(() => {
        pumpRef.current = pump;
    });

    useEffect(() => {
        gone.current = false;
        waiting.current ??= new Map(Object.entries(unsent.read<AllKept>(interviewId) ?? {}));
        const now = () => void pumpRef.current();
        now();
        addEventListener("online", now);
        return () => {
            removeEventListener("online", now);
            gone.current = true;
            now();
        };
    }, [interviewId]);

    return {
        typed,
        /** The server can't be reached; everything typed is still on this device. */
        failing,
        put(questionId: string, kept: Kept) {
            setTyped((all) => ({ ...all, [questionId]: kept }));
            waiting.current!.set(questionId, kept);
            store((all) => ({ ...all, [questionId]: kept }));
            clearTimeout(timer.current);
            timer.current = setTimeout(() => void pumpRef.current(), SEND_AFTER_MS);
        },
        /** Sends nothing while `move` runs, so that what was typed can't arrive after the answer it became. */
        async during<T>(move: () => Promise<T>): Promise<T> {
            held.current = true;
            try {
                await line.current;
                return await move();
            } finally {
                held.current = false;
                if (waiting.current!.size) void pumpRef.current();
            }
        },
        /** Sends all that is left; false when the server couldn't be reached. */
        async settle() {
            await pumpRef.current();
            return waiting.current!.size === 0;
        },
        /** Goes on until everything is sent; false when the page was left before that. */
        async settled() {
            while (!gone.current) {
                await pumpRef.current();
                if (!waiting.current!.size) return true;
                await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
            }
            return false;
        },
        forget(questionId: string) {
            setTyped((all) => without(all, questionId));
            waiting.current!.delete(questionId);
            store((all) => without(all, questionId));
        },
        forgetAll() {
            setTyped({});
            waiting.current!.clear();
            unsent.clear(interviewId);
        },
    };
}
