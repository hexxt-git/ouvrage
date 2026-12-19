import { useState, useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

/** The text as it stands now, in the list of versions. */
export const CURRENT = "current";

/**
 * Kept in the URL: which version the history shows, without which the document is open for writing, and the passage to
 * show on arrival, under its heading.
 */
export type DocumentView = { version?: string; section?: string; passage?: string };

const written = (value: unknown) => (typeof value === "string" && value ? value : undefined);

export const validateDocumentView = (search: Record<string, unknown>): DocumentView => ({
    version: written(search.version),
    section: written(search.section),
    passage: written(search.passage),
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

/** Has the next document open with its chat. */
export const openChat = () => useChatStore.setState({ open: true });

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
 * The chat beside the text. Where there is no room it starts closed, unless it was `asked` for, and opens over
 * the text.
 */
export function useChat(asked: boolean) {
    const [covering, setCovering] = useState(asked);
    const { open } = useChatStore();
    const wide = useMedia(BESIDE);
    const show = (next: boolean) => (wide ? useChatStore.setState({ open: next }) : setCovering(next));
    return { beside: wide && open, covering: !wide && covering, open: wide ? open : covering, show };
}
