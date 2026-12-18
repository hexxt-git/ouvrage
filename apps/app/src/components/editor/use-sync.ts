import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Editor } from "@tiptap/react";
import type { DocumentDetails } from "@ouvrage/shared";
import { isRefused, RETRY_MS, unsent } from "@/libs/unsent";
import { useTRPC } from "@/trpc";
import { markdownOf } from "@/components/common/rich-text/document-markdown";
import { mergeText } from "./merge";
import { showText } from "./show-text";
import { usePatchDocument } from "./use-document";

const SAVE_AFTER_MS = 800;
const BACK_UP_AFTER_MS = 200;
/** A save that keeps finding newer text gives up after this many; the next edit tries again. */
const MAX_TRIES = 5;

/** As the editor gives it back when nothing was touched. */
const asLines = (markdown: string) => markdown.replace(/\r\n?/g, "\n");

/** What was written here and not saved yet, and the text it was written over. */
type Backup = { base: string; markdown: string };

export type Saving = {
    /** `unreached`: the changes are on this device until the server can be reached. `failed`: it refused them. */
    state: "saved" | "unreached" | "failed";
    flush: () => Promise<unknown>;
};

/**
 * Keeps the editor and the server's text the same: saves once typing pauses and when the editor closes, and takes
 * in what others wrote. When both changed, the two are merged. Until a save goes through, what was written is also
 * on this device, for the next time the document is opened.
 */
export function useSync(editor: Editor, { id, markdown, revision, status }: DocumentDetails): Saving {
    const trpc = useTRPC();
    const patch = usePatchDocument(id);
    const queryClient = useQueryClient();
    const [state, setState] = useState<Saving["state"]>("saved");
    const { mutateAsync } = useMutation(
        // Offline it has to fail rather than wait, or nothing else could be sent.
        trpc.documents.save.mutationOptions({ networkMode: "always" }),
    );
    const me = queryClient.getQueryData(trpc.me.queryKey())?.id ?? "";
    const backupKey = `document/${me}/${id}`;
    const locked = status === "approved";
    /** The last text both sides had. */
    const agreed = useRef<{ text: string; revision: number }>(undefined);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const backupTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    /** One thing at a time, or an answer could arrive for a text that isn't agreed on any more. */
    const line = useRef<Promise<unknown>>(Promise.resolve());

    /** Takes in the server's text, under what was written here since the last agreed one. */
    function receive(mine: string, theirs: { markdown: string; revision: number }) {
        const text = asLines(theirs.markdown);
        const before = agreed.current!.text;
        // A difference in style alone, such as a table's padding, must not count as both having changed a line.
        const { tidy } = markdownOf(editor);
        const merged = mine === before ? text : mergeText(tidy(before), tidy(mine), tidy(text));
        agreed.current = { text, revision: theirs.revision };
        if (merged !== mine && !editor.isDestroyed) showText(editor, merged);
        return merged;
    }

    async function save(mine: string) {
        for (let tries = 0; tries < MAX_TRIES && mine !== agreed.current!.text; tries++) {
            const sent = mine;
            const answer = await mutateAsync({
                id,
                markdown: sent,
                revision: agreed.current!.revision,
            });
            if (answer.saved) {
                agreed.current = { text: sent, revision: answer.revision };
                patch((document) =>
                    document.revision < answer.revision
                        ? {
                              markdown: sent,
                              revision: answer.revision,
                              updatedAt: answer.updatedAt,
                              review: document.review && "waiting",
                          }
                        : {},
                );
                return;
            }
            mine = receive(editor.isDestroyed ? sent : editor.getMarkdown(), answer);
        }
    }

    function backUp() {
        clearTimeout(backupTimer.current);
        if (timer.current === undefined || editor.isDestroyed) return;
        const { text } = agreed.current!;
        const written = editor.getMarkdown();
        if (written !== text) unsent.write(backupKey, { base: text, markdown: written } satisfies Backup);
    }

    function flush() {
        if (timer.current === undefined) return line.current;
        clearTimeout(timer.current);
        timer.current = undefined;
        // When the editor closes, its text has to be read now.
        const [left, from] = [editor.getMarkdown(), agreed.current!.text];
        line.current = line.current
            .then(() =>
                save(
                    editor.isDestroyed
                        ? from === agreed.current!.text
                            ? left
                            : mergeText(from, left, agreed.current!.text)
                        : editor.getMarkdown(),
                ),
            )
            .then(() => {
                setState("saved");
                if (timer.current === undefined) unsent.clear(backupKey);
            })
            .catch((error: unknown) => {
                setState(isRefused(error) ? "failed" : "unreached");
                if (isRefused(error) || editor.isDestroyed) return;
                timer.current ??= setTimeout(() => void flushRef.current(), RETRY_MS);
            });
        return line.current;
    }
    const flushRef = useRef(flush);
    const backUpRef = useRef(backUp);
    useEffect(() => {
        flushRef.current = flush;
        backUpRef.current = backUp;
    });

    useEffect(() => {
        const onUpdate = () => {
            clearTimeout(timer.current);
            timer.current = setTimeout(() => void flushRef.current(), SAVE_AFTER_MS);
            clearTimeout(backupTimer.current);
            backupTimer.current = setTimeout(() => backUpRef.current(), BACK_UP_AFTER_MS);
        };
        const onHide = () => backUpRef.current();
        const onOnline = () => void flushRef.current();
        editor.on("update", onUpdate);
        addEventListener("pagehide", onHide);
        addEventListener("online", onOnline);
        return () => {
            editor.off("update", onUpdate);
            removeEventListener("pagehide", onHide);
            removeEventListener("online", onOnline);
            backUpRef.current();
            void flushRef.current();
        };
    }, [editor]);

    useEffect(() => {
        if (!agreed.current) {
            agreed.current = { text: asLines(markdown), revision };
            const left = locked ? null : unsent.read<Backup>(backupKey);
            const merged = left && mergeText(left.base, left.markdown, agreed.current.text);
            if (merged && merged !== agreed.current.text) {
                showText(editor, merged);
                timer.current = setTimeout(() => void flushRef.current(), 0);
            } else if (left) unsent.clear(backupKey);
        }
        line.current = line.current.then(() => {
            if (editor.isDestroyed || revision <= agreed.current!.revision) return;
            receive(editor.getMarkdown(), { markdown, revision });
        });
        // `receive` only reads refs and the editor.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editor, markdown, revision, locked, backupKey]);

    return {
        state,
        flush: () => flushRef.current(),
    };
}
