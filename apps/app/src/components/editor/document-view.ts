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

const PANELS = ["issues", "assistant"] as const;
export type Panel = (typeof PANELS)[number];

/** The tab beside the document, as the person left it. */
const usePanelStore = create<{ shown: Panel }>()(
    persist((): { shown: Panel } => ({ shown: "issues" }), {
        name: "editor",
        merge: (saved, initial) => {
            const { shown } = (saved ?? {}) as Partial<typeof initial>;
            return { shown: PANELS.find((panel) => panel === shown) ?? initial.shown };
        },
    }),
);

/** Below this window width the panel would leave the text less than a readable column. */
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
 * The panel beside the text. Where there is no room (`wide` is false) it starts closed, since nobody asked for
 * it, and `covering` says it is out over the text.
 */
export function usePanels() {
    const [covering, setCovering] = useState(false);
    const { shown } = usePanelStore();
    const wide = useMedia(BESIDE);
    return {
        wide,
        shown,
        covering,
        show(panel: Panel) {
            if (!wide) setCovering(true);
            usePanelStore.setState({ shown: panel });
        },
        close: () => setCovering(false),
    };
}
