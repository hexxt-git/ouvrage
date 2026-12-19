import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { FileInput, FileInputDropzone, FileInputTrigger, FileRows } from "@ouvrage/ui/file-input";
import { Icon } from "@ouvrage/ui/icon";
import { toast } from "@ouvrage/ui/toast";
import type { InputProps } from "./input-props";

const UNITS = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;

export function fileSize(bytes: number, locale: string | undefined) {
    const power = Math.min(Math.floor(Math.log10(Math.max(bytes, 1)) / 3), UNITS.length - 1);
    return new Intl.NumberFormat(locale, {
        style: "unit",
        unit: UNITS[power],
        // Short, a byte stays "byte" whatever their number.
        unitDisplay: power ? "short" : "long",
        maximumFractionDigits: 0,
    }).format(bytes / 1000 ** power);
}

const IMAGES = [".png", ".jpg", ".jpeg", ".webp"];

/** The kinds of file in words: "PDF, MD, images". */
export const fileTypes = (accept: string[], t: TFunction) =>
    [
        ...accept.filter((type) => !IMAGES.includes(type)).map((type) => type.slice(1).toUpperCase()),
        ...(accept.some((type) => IMAGES.includes(type)) ? [t("interview.files.images")] : []),
    ].join(", ");

export function FilesInput({ input, value, onChange, labelledBy }: InputProps<"files">) {
    const { t, i18n } = useTranslation();
    return (
        <FileInput
            multiple
            aria-labelledby={labelledBy}
            accept={input.accept}
            // Only names and sizes are kept, which is all the rows show.
            value={value as File[]}
            onValueChange={(files) => onChange(files)}
            onReject={() => toast.error(t("interview.files.rejected", { types: fileTypes(input.accept, t) }))}
        >
            <div className="flex flex-col gap-3">
                <FileInputDropzone className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-card border border-dashed border-graphite/30 bg-raised px-5 py-6 text-center font-display transition-colors data-dragging:border-link data-dragging:bg-hover">
                    <p className="text-[15px] font-semibold text-ink">{t("interview.files.drop")}</p>
                    <FileInputTrigger className="gap-2 bg-surface">
                        <Icon name="upload" />
                        {t("interview.files.choose")}
                    </FileInputTrigger>
                    <p className="text-sm font-medium text-muted">{fileTypes(input.accept, t)}</p>
                </FileInputDropzone>
                <FileRows
                    label={t("interview.files.list")}
                    size={(bytes) => fileSize(bytes, i18n.resolvedLanguage)}
                />
            </div>
        </FileInput>
    );
}
