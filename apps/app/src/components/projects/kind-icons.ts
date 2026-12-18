import type { DocumentKind } from "@ouvrage/shared";
import type { IconName } from "@ouvrage/ui/icon";

export const KIND_ICONS: Record<DocumentKind, IconName> = {
    cdc: "gavel",
    tdr: "drafting-compass",
    prd: "target",
    brd: "briefcase",
    srs: "code-window",
    frd: "document-flowchart",
    other: "other",
};
