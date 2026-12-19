import { useRef, useState, type PointerEvent } from "react";
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { readImageAddress, TEXT_WIDTH } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Image, type ImageAttrs } from "@/components/common/rich-text/image";
import { retryUpload, useUploads } from "./image-uploads";
import { startDrag } from "./pointer-drag";
import { useEditable } from "./review";

const IMAGE_MIN = 48;

/** An image in the text: what it shows, its caption, and how far it is when it is being sent. */
function ImageView({ editor, node, selected, updateAttributes, deleteNode }: ReactNodeViewProps) {
    const { t } = useTranslation();
    const { src, alt, width } = node.attrs as ImageAttrs;
    const editable = useEditable(editor);
    const upload = useUploads((uploads) => uploads[src]);
    const picture = useRef<HTMLImageElement>(null);
    const [dragged, setDragged] = useState<number>();
    const [missing, setMissing] = useState<string>();
    const stored = readImageAddress(src) !== null;
    const shown = stored ? src : upload?.preview;
    const broken = upload?.state === "failed" || upload?.state === "unreadable";
    const gone = missing === src;

    /** The button goes with what it does, and the focus would go with it. */
    function back(run: () => void) {
        run();
        editor.commands.focus(null, { scrollIntoView: false });
    }

    function resize(event: PointerEvent) {
        const image = picture.current;
        if (!image) return;
        event.preventDefault();
        const start = image.getBoundingClientRect().width;
        const around = image.closest("td, th, li, blockquote, .document")!;
        const room = around.getBoundingClientRect().width;
        const scale = around.matches("td, th") ? 1 : TEXT_WIDTH / room;
        let now = start * scale;
        startDrag(event, {
            cursor: "ew-resize",
            onMove: ({ clientX }) => {
                const wide = Math.min(Math.max(start + clientX - event.clientX, IMAGE_MIN), room);
                now = Math.round(Math.min(wide * scale, TEXT_WIDTH));
                setDragged(now);
            },
            onEnd: (dropped) => {
                setDragged(undefined);
                if (dropped) updateAttributes({ width: now });
            },
        });
    }

    const size = dragged ?? width;
    return (
        <NodeViewWrapper
            as="span"
            className={cn("image", size && "image-sized", selected && "image-selected")}
            // A width is counted on a page `TEXT_WIDTH` wide, except in a cell.
            style={
                size
                    ? {
                          "--image-share": `${Math.min(size / TEXT_WIDTH, 1) * 100}%`,
                          "--image-width": `${size}px`,
                      }
                    : undefined
            }
        >
            {broken && (
                <span role="alert" className="image-failure">
                    {shown && !gone && (
                        <span>{t(`editor.image.${upload.state as "failed" | "unreadable"}`)}</span>
                    )}
                    {upload.state === "failed" && (
                        <Button
                            variant="outline"
                            className="h-8 px-3 text-sm"
                            onClick={() => back(() => retryUpload(src))}
                        >
                            {t("editor.image.retry")}
                        </Button>
                    )}
                    <Button variant="outline" className="h-8 px-3 text-sm" onClick={() => back(deleteNode)}>
                        {t("editor.image.remove")}
                    </Button>
                </span>
            )}
            {shown && !gone ? (
                <span className="image-frame">
                    <img
                        ref={picture}
                        src={shown}
                        alt={alt}
                        draggable={false}
                        loading="lazy"
                        className={cn(!stored && "opacity-45")}
                        onError={() => setMissing(src)}
                    />
                    {editable && stored && (
                        <span aria-hidden="true" className="image-handle" onPointerDown={resize} />
                    )}
                    {upload && !broken && !stored && (
                        <span
                            role="progressbar"
                            aria-label={t("editor.image.sending")}
                            aria-valuenow={Math.round(upload.progress * 100)}
                            className="image-progress"
                        >
                            <span style={{ width: `${Math.max(upload.progress, 0.04) * 100}%` }} />
                        </span>
                    )}
                </span>
            ) : (
                <span className="image-absent">
                    <Icon name="image" />
                    <span className="min-w-0">
                        {upload && !broken
                            ? t("editor.image.sending")
                            : broken
                              ? t(`editor.image.${upload.state as "failed" | "unreadable"}`)
                              : t(
                                    stored || !/^https?:/i.test(src)
                                        ? "editor.image.missing"
                                        : "editor.image.outside",
                                )}
                    </span>
                </span>
            )}
            {alt && <span className="image-caption">{alt}</span>}
        </NodeViewWrapper>
    );
}

export const EditableImage = Image.extend({
    addNodeView: () => ReactNodeViewRenderer(ImageView, { as: "span", className: "image-node" }),
});
