import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PENDING_IMAGE, readImageAddress } from "@ouvrage/shared";
import { Icon } from "@ouvrage/ui/icon";
import { Musing } from "@/components/common/musing";

/** An image of a text that is only shown. One from elsewhere is named, never fetched. */
export function StoredImage({ src, alt, width }: { src: string; alt: string; width?: number | null }) {
    const { t } = useTranslation();
    const [failed, setFailed] = useState(false);
    const stored = readImageAddress(src) !== null;
    const caption = alt && <span className="pt-1.5 text-[0.9em] leading-snug text-muted">{alt}</span>;
    if (src.startsWith(PENDING_IMAGE))
        return (
            <span className="flex flex-col">
                <span className="flex aspect-3/2 w-full items-center justify-center rounded-md border border-line bg-raised px-4">
                    <Musing about="draw" label={t("editor.drawing")} />
                </span>
                {caption}
            </span>
        );
    if (stored && !failed)
        return (
            <span className="inline-flex max-w-full flex-col">
                <img
                    src={src}
                    alt={alt}
                    width={width ?? undefined}
                    loading="lazy"
                    className="max-w-full rounded-md"
                    onError={() => setFailed(true)}
                />
                {caption && (
                    <span aria-hidden="true" className="contents">
                        {caption}
                    </span>
                )}
            </span>
        );
    return (
        <span className="inline-flex items-center gap-2 rounded-md bg-band px-2.5 py-1 text-sm text-ink-soft">
            <Icon name="image" />
            {alt || t(stored ? "editor.image.missing" : "editor.image.outside")}
        </span>
    );
}
