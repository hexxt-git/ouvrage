import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { NodeSelection, type EditorState } from "@tiptap/pm/state";
import { useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { useTranslation } from "react-i18next";
import { readImageAddress, TEXT_WIDTH } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Icon } from "@ouvrage/ui/icon";
import { Input } from "@ouvrage/ui/input";
import { Toolbar, ToolbarButton, ToolbarSeparator, ToolbarToggle } from "@ouvrage/ui/toolbar";
import type { ImageAttrs } from "@/components/common/rich-text/image";
import { replaceImage } from "./image-uploads";
import { cellAt } from "./table-commands";

const SHARES = [25, 50, 75, 100] as const;

function selectedImage({ selection }: EditorState) {
    if (!(selection instanceof NodeSelection) || selection.node.type.name !== "image") return null;
    return { position: selection.from, attrs: selection.node.attrs as ImageAttrs };
}

/** Over the selected image: its caption, its size, another in its place, or none. */
export function ImageMenu({
    editor,
    scroller,
    onAsk,
}: {
    editor: Editor;
    scroller: RefObject<HTMLElement | null>;
    /** Asks the assistant to change it. */
    onAsk: () => void;
}) {
    const { t } = useTranslation();
    const [naming, setNaming] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const image = useEditorState({
        editor,
        selector: ({ editor }) => {
            const found = selectedImage(editor.state);
            return found && { ...found, inCell: cellAt(editor.state.doc, found.position) !== null };
        },
    });
    const position = image?.position;
    useEffect(() => setNaming(false), [position]);

    const set = (attrs: Partial<ImageAttrs>) => {
        const { tr } = editor.state;
        const found = selectedImage(editor.state);
        if (!found) return;
        tr.setNodeMarkup(found.position, null, { ...found.attrs, ...attrs });
        tr.setSelection(NodeSelection.create(tr.doc, found.position));
        editor.view.dispatch(tr);
    };

    return (
        <>
            <input
                ref={input}
                type="file"
                accept="image/*"
                hidden
                onChange={({ currentTarget }) => {
                    const [file] = currentTarget.files ?? [];
                    const found = selectedImage(editor.state);
                    if (file && found) replaceImage(editor, found.position, file);
                    currentTarget.value = "";
                }}
            />
            <BubbleMenu
                editor={editor}
                pluginKey="imageMenu"
                updateDelay={0}
                appendTo={() => scroller.current ?? document.body}
                className="z-20"
                options={{ placement: "top-start", offset: 8 }}
                shouldShow={({ editor, state }) => editor.isEditable && selectedImage(state) !== null}
            >
                {image &&
                    (naming ? (
                        <CaptionForm
                            caption={image.attrs.alt}
                            onDone={(alt) => {
                                if (alt !== null) set({ alt });
                                setNaming(false);
                                editor.view.focus();
                            }}
                        />
                    ) : (
                        <Toolbar
                            aria-label={t("editor.image.menu")}
                            onMouseDown={(event) => event.preventDefault()}
                        >
                            <ToolbarButton className="px-2.5 text-ink" onClick={() => setNaming(true)}>
                                <Icon name="pencil" />
                                {t(image.attrs.alt ? "editor.image.editCaption" : "editor.image.addCaption")}
                            </ToolbarButton>
                            {!image.inCell && (
                                <>
                                    <ToolbarSeparator />
                                    {SHARES.map((share) => {
                                        const width = Math.round((TEXT_WIDTH * share) / 100);
                                        return (
                                            <ToolbarToggle
                                                key={share}
                                                aria-label={t("editor.image.width", { share })}
                                                title={t("editor.image.width", { share })}
                                                pressed={image.attrs.width === width}
                                                onPressedChange={() => set({ width })}
                                                className="px-2 tabular-nums"
                                            >
                                                {share}%
                                            </ToolbarToggle>
                                        );
                                    })}
                                </>
                            )}
                            <ToolbarSeparator />
                            {readImageAddress(image.attrs.src) && (
                                <ToolbarButton
                                    aria-label={t("editor.image.ask")}
                                    title={t("editor.image.ask")}
                                    className="w-8.5 px-0"
                                    onClick={onAsk}
                                >
                                    <Icon name="chat" />
                                </ToolbarButton>
                            )}
                            <ToolbarButton
                                aria-label={t("editor.image.replace")}
                                title={t("editor.image.replace")}
                                className="w-8.5 px-0"
                                onClick={() => input.current?.click()}
                            >
                                <Icon name="upload" className="size-4.5" />
                            </ToolbarButton>
                            <ToolbarButton
                                aria-label={t("editor.image.remove")}
                                title={t("editor.image.remove")}
                                className="w-8.5 px-0"
                                onClick={() => editor.chain().deleteSelection().focus().run()}
                            >
                                <Icon name="trash" />
                            </ToolbarButton>
                        </Toolbar>
                    ))}
            </BubbleMenu>
        </>
    );
}

function CaptionForm({ caption, onDone }: { caption: string; onDone: (caption: string | null) => void }) {
    const { t } = useTranslation();
    const [text, setText] = useState(caption);
    function submit(event: FormEvent) {
        event.preventDefault();
        onDone(text.trim());
    }
    return (
        <form
            onSubmit={submit}
            onKeyDown={(event) => {
                if (event.key !== "Escape") return;
                event.stopPropagation();
                onDone(null);
            }}
            className="flex w-max items-center gap-1 rounded-card border border-edge bg-surface shadow-float p-1"
        >
            <Input
                autoFocus
                aria-label={t("editor.image.caption")}
                placeholder={t("editor.image.captionHint")}
                value={text}
                onValueChange={setText}
                maxLength={300}
                className="h-8.5 w-80 border-0 px-2.5 text-sm tracking-normal focus-visible:ring-0"
            />
            <Button type="submit" className="h-8.5 px-3 text-sm tracking-normal">
                {t("editor.setLink")}
            </Button>
        </form>
    );
}
