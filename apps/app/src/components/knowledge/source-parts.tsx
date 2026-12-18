import type { ReactNode } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import { useTranslation } from "react-i18next";
import type { AppRouter } from "@ouvrage/api";
import { READABLE_FILES, SOURCE_BYTES_MAX, type SourceStatus } from "@ouvrage/shared";
import { FileIcon } from "@ouvrage/ui/file-icon";
import { FileInput, FileInputDropzone } from "@ouvrage/ui/file-input";
import type { IconName } from "@ouvrage/ui/icon";
import { Badge } from "@ouvrage/ui/table";
import { toast } from "@ouvrage/ui/toast";
import { fileSize, fileTypes } from "@/components/interview/inputs/files-input";

type Outputs = inferRouterOutputs<AppRouter>["knowledge"];
/** A file or a note of the company, as a list shows it, with what the caller may do. */
export type ListedSource = Outputs["sources"]["entries"][number];
export type OpenSource = Outputs["source"];

const glyphOf = (file: ListedSource["file"]): IconName =>
    !file ? "pencil" : /spreadsheet/.test(file.mime) ? "table" : "document-text";

export function SourceIcon({ file, className }: Pick<ListedSource, "file"> & { className?: string }) {
    return <FileIcon glyph={glyphOf(file)} className={className} />;
}

/** "PDF, 2 MB", or that it is a note. */
export function SourceKind({ file }: Pick<ListedSource, "file">) {
    const { t, i18n } = useTranslation();
    return file
        ? `${file.name.split(".").at(-1)!.toUpperCase()}, ${fileSize(file.size, i18n.resolvedLanguage)}`
        : t("knowledge.note");
}

const TONES = { reading: "waiting", ready: "positive", failed: "negative", unread: "neutral" } as const;

export function SourceBadge({ status }: { status: SourceStatus }) {
    const { t } = useTranslation();
    return (
        <Badge tone={TONES[status]} dot>
            {t(`knowledge.statuses.${status}`)}
        </Badge>
    );
}

/** Takes files dropped anywhere on the page, and those of a `FileInputTrigger` among its children. */
export function SourceDrop({
    hint,
    files: held,
    onFiles,
    className,
    children,
}: {
    /** Where a dropped file goes. */
    hint: string;
    /** Those held until they are sent: `onFiles` then gets the whole list, also when one is taken back. */
    files?: File[];
    onFiles: (files: File[]) => void;
    className?: string;
    children: ReactNode;
}) {
    const { t, i18n } = useTranslation();
    return (
        <FileInput
            multiple
            aria-label={t("knowledge.upload")}
            accept={READABLE_FILES}
            minSize={1}
            maxSize={SOURCE_BYTES_MAX}
            value={held ?? []}
            onValueChange={(files, details) => {
                if (!held) details.cancel();
                onFiles(files);
            }}
            onReject={() =>
                toast.error(
                    t("knowledge.rejected", {
                        types: fileTypes(READABLE_FILES, t),
                        size: fileSize(SOURCE_BYTES_MAX, i18n.resolvedLanguage),
                    }),
                )
            }
            className={className}
        >
            {children}
            <FileInputDropzone
                target="document"
                className="pointer-events-none absolute inset-2.5 z-10 hidden items-center justify-center rounded-panel border-2 border-dashed border-ink/40 bg-surface/90 font-display text-xl font-bold text-ink data-dragging:flex"
            >
                {hint}
            </FileInputDropzone>
        </FileInput>
    );
}
