import { useRef, useState } from "react";
import { upload, type Uploaded } from "@/libs/upload";
import { useTRPCClient } from "@/trpc";

/** Sends files to storage. Those that got there aren't sent again when the rest is tried once more. */
export function useUploads() {
    const client = useTRPCClient();
    const stored = useRef<WeakMap<File, Uploaded>>(undefined);
    const [sending, setSending] = useState<{ name: string; part: number } | null>(null);

    async function send(files: File[]): Promise<Uploaded[]> {
        stored.current ??= new WeakMap();
        const known = stored.current;
        const total = files.reduce((sum, { size }) => sum + size, 0) || 1;
        const sent = new Map(files.map((file) => [file, known.has(file) ? file.size : 0]));
        const show = () => {
            const part = [...sent.values()].reduce((sum, size) => sum + size, 0) / total;
            setSending({ name: files[0]!.name, part: Math.min(part, 1) });
        };
        show();
        try {
            const outcomes = await Promise.allSettled(
                files.map(async (file) => {
                    const done =
                        known.get(file) ??
                        (await upload(client, file, (bytes) => {
                            sent.set(file, bytes);
                            show();
                        }));
                    known.set(file, done);
                    return done;
                }),
            );
            return outcomes.map((outcome) => {
                if (outcome.status === "rejected") throw outcome.reason;
                return outcome.value;
            });
        } finally {
            setSending(null);
        }
    }

    return { sending, send };
}
