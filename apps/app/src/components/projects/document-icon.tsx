import type { ComponentProps } from "react";
import type { DocumentKind } from "@ouvrage/shared";
import { FileIcon } from "@ouvrage/ui/file-icon";
import type { IconName } from "@ouvrage/ui/icon";

const GLYPHS: Record<DocumentKind, IconName> = {
    cdc: "gavel",
    tdr: "drafting-compass",
    prd: "target",
    brd: "briefcase",
    srs: "code-window",
    frd: "document-flowchart",
    other: "other",
};

/** A document as a file with its kind's glyph. The glyph never stands for a document on its own. */
export function DocumentIcon({
    kind,
    ...props
}: { kind: DocumentKind } & Omit<ComponentProps<typeof FileIcon>, "glyph">) {
    return <FileIcon glyph={GLYPHS[kind]} {...props} />;
}
