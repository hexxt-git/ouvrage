import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { DocumentStatus, ProjectStatus, ReviewCategory } from "@ouvrage/shared";

const OVERVIEW_LISTS = ["issues", "projects", "documents"] as const;
export type OverviewList = (typeof OVERVIEW_LISTS)[number];

/** The overview's open tab, and the filter of each list; no filter means all of it. */
type OverviewView = {
    list: OverviewList;
    issues?: ReviewCategory;
    projects?: ProjectStatus;
    documents?: DocumentStatus;
};

/** The tab is remembered in localStorage; the filters last until a reload, so none hides work for days. */
export const useOverviewView = create<OverviewView>()(
    persist((): OverviewView => ({ list: "issues" }), {
        name: "overview",
        partialize: ({ list }) => ({ list }),
        merge: (saved, initial) => {
            const { list } = (saved ?? {}) as Partial<OverviewView>;
            return { ...initial, list: OVERVIEW_LISTS.find((known) => known === list) ?? initial.list };
        },
    }),
);
