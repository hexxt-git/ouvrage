import { useState, useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

/** The text as it stands now, in the list of versions. */
export const CURRENT = "current";

/** Which version the history shows, kept in the URL; without one the document is open for writing. */
export type DocumentView = { version?: string };

export const validateDocumentView = ({ version }: Record<string, unknown>): DocumentView => ({
    version: typeof version === "string" && version ? version : undefined,
});

/** The list unfolded in the chat: there is room for one at a time. */
type ChatList = "issues" | "questions" | null;
/** Whether the assistant is beside the document, and the list unfolded in it, as the person left them. */
type Left = { open: boolean; list: ChatList };
const useChatStore = create<Left>()(
    persist((): Left => ({ open: true, list: "issues" }), {
        name: "editor",
        merge: (saved, initial) => {
            const { open, list } = (saved ?? {}) as Partial<Left>;
            return { open: open ?? initial.open, list: list === undefined ? initial.list : list };
        },
    }),
);

export function useChatList() {
    const { list } = useChatStore();
    return [list, (next: ChatList) => useChatStore.setState({ list: next })] as const;
}

/** Below this window width the chat would leave the text less than a readable column. */
const BESIDE = "(min-width: 1060px)";

const useMedia = (query: string) =>
    useSyncExternalStore(
        (listener) => {
            const media = matchMedia(query);
            media.addEventListener?.("change", listener);
            return () => media.removeEventListener?.("change", listener);
        },
        () => matchMedia(query).matches,
    );

/**
 * The chat beside the text. Where there is no room it starts closed, since nobody asked for it, and opens over
 * the text.
 */
export function useChat() {
    const [covering, setCovering] = useState(false);
    const { open } = useChatStore();
    const wide = useMedia(BESIDE);
    const show = (next: boolean) => (wide ? useChatStore.setState({ open: next }) : setCovering(next));
    return { beside: wide && open, covering: !wide && covering, open: wide ? open : covering, show };
}
