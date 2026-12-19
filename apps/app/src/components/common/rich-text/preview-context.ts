import { createContext } from "react";
import type { TagTarget } from "@ouvrage/shared";

/** What can be shown over the page. */
export type Previewed = Extract<TagTarget, { type: "document" | "knowledge" }>;

/** Shows what a link leads to over the page; null where there is no such dialog, and links then open a page. */
export const PreviewContext = createContext<((target: Previewed) => void) | null>(null);
