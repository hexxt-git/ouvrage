import { create } from "zustand";
import { persist } from "zustand/middleware";

type SidebarState = {
    open: boolean;
    /** Folded for a page that needs the width, not by the person: `restore` opens it again. */
    autoFolded: boolean;
    /** The person's own choice: from then on it stands. */
    toggle: () => void;
    autoFold: () => void;
    restore: () => void;
};

/** Both are remembered, so a reload on the page that folded it still opens it after. */
export const useSidebar = create<SidebarState>()(
    persist(
        (set) => ({
            open: true,
            autoFolded: false,
            toggle: () => set(({ open }) => ({ open: !open, autoFolded: false })),
            autoFold: () => set((state) => (state.open ? { open: false, autoFolded: true } : state)),
            restore: () => set((state) => (state.autoFolded ? { open: true, autoFolded: false } : state)),
        }),
        { name: "sidebar", partialize: ({ open, autoFolded }) => ({ open, autoFolded }) },
    ),
);
