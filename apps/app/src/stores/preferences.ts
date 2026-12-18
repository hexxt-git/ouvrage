import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { DocumentKind } from "@ouvrage/shared";

/** Device preferences only. Server state belongs to React Query, never here. */
type Preferences = {
    lastKind: DocumentKind;
    setLastKind: (kind: DocumentKind) => void;
};

export const usePreferences = create<Preferences>()(
    persist(
        (set) => ({
            lastKind: "prd",
            setLastKind: (lastKind) => set({ lastKind }),
        }),
        { name: "preferences" },
    ),
);
