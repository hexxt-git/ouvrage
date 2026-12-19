import { useEffect, useEffectEvent, useRef, useState, type FocusEventHandler } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { controlClass } from "@ouvrage/ui/input";
import { cn } from "@ouvrage/ui/cn";
import { RichTextRoot } from "@ouvrage/ui/rich-text";
import { BlockHandle } from "@/components/editor/block-handle";
import { BlockKeys } from "@/components/editor/block-moves";
import { fieldContent } from "./content";
import { FormatBar } from "./format-bar";
import { SelectionMenu } from "./selection-menu";
import { SlashMenu } from "./slash-menu";
import { TagMenu } from "./tag-menu";

const markdownIn = (editor: Editor) => (editor.isEmpty ? "" : editor.getMarkdown().trimEnd());

const frameClass =
    "border-edge py-3.5 text-base leading-6.5 tracking-normal focus-within:border-ring/40 focus-within:ring-2 focus-within:ring-ring/15";

type Naming = { "aria-label": string; labelledBy?: never } | { "aria-label"?: never; labelledBy: string };

/**
 * A field people write in as they do in a document: Markdown as they type it, / for lists, @ for people and # for
 * projects and documents. Its value is Markdown.
 */
export function RichText({
    value,
    onValueChange,
    placeholder,
    single = false,
    page = false,
    maxLength,
    onEnter,
    autoFocus = false,
    onFocus,
    bare = false,
    bar = !single && !bare,
    tags = true,
    className,
    ...naming
}: Naming & {
    value: string;
    onValueChange: (value: string) => void;
    placeholder?: string;
    /** One line, whose Enter submits the form around it. */
    single?: boolean;
    /**
     * A text of its own rather than an answer: with titles and tables, like a document, and a handle beside each
     * block, in a margin that sticks out at the start.
     */
    page?: boolean;
    maxLength?: number;
    /** What Enter does instead of starting a line; Shift and Enter still does. */
    onEnter?: () => void;
    autoFocus?: boolean;
    onFocus?: FocusEventHandler;
    /** Without a border of its own, inside something that has one. */
    bare?: boolean;
    /** The buttons for formatting, over the text. `className` is then for the two together. */
    bar?: boolean;
    /** Off where there is nothing to tag yet. */
    tags?: boolean;
    className?: string;
}) {
    const root = useRef<HTMLDivElement>(null);
    const shown = useRef(value);
    const enter = useRef<() => void>(undefined);
    const named = { "aria-label": naming["aria-label"], "aria-labelledby": naming.labelledBy };
    const [content] = useState(value);
    const changed = useEffectEvent((editor: Editor) => {
        const next = markdownIn(editor);
        if (next === shown.current) return;
        shown.current = next;
        onValueChange(next);
    });
    const [extensions] = useState(() => [
        ...fieldContent({
            single,
            page,
            max: maxLength,
            onEnter: single || onEnter ? () => enter.current?.() : undefined,
        }),
        ...(page ? [BlockKeys] : []),
    ]);
    const editor = useEditor({
        extensions,
        content,
        contentType: "markdown",
        autofocus: autoFocus ? "end" : false,
        editorProps: {
            transformPastedText: (text) => (single ? text.trim().replace(/\s*\n\s*/g, " ") : text),
            attributes: {
                role: "textbox",
                "aria-multiline": String(!single),
                ...(named["aria-label"] && { "aria-label": named["aria-label"] }),
                ...(named["aria-labelledby"] && { "aria-labelledby": named["aria-labelledby"] }),
                ...(placeholder && { "aria-placeholder": placeholder }),
                ...(page && { spellcheck: "false", autocorrect: "off" }),
            },
        },
    });

    useEffect(() => {
        enter.current = onEnter ?? (() => root.current?.closest("form")?.requestSubmit());
    });
    useEffect(() => {
        const onUpdate = () => changed(editor);
        editor.on("update", onUpdate);
        return () => void editor.off("update", onUpdate);
    }, [editor]);
    useEffect(() => {
        if (value === shown.current) return;
        shown.current = value;
        editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
    }, [editor, value]);

    const field = (
        <RichTextRoot
            ref={root}
            value={value}
            onValueChange={onValueChange}
            {...named}
            onFocus={onFocus}
            // A press below the text goes to its end, as in a textarea.
            onMouseDown={(event) => {
                if (event.target !== root.current && event.target !== editor.view.dom.parentElement) return;
                event.preventDefault();
                editor.commands.focus("end");
            }}
            className={cn(
                !bare && !bar && controlClass,
                "rich-text relative cursor-text overflow-y-auto",
                bar && "min-h-0 flex-auto px-4 py-3 text-base leading-6.5",
                page && "rich-page -ms-12 ps-12",
                page && bar && "overflow-visible px-0 ps-12 pt-5 text-[17px] leading-7",
                !bare && !bar && frameClass,
                !bar && className,
            )}
        >
            {placeholder && !value && (
                <span
                    aria-hidden="true"
                    className={cn(
                        "pointer-events-none absolute inset-x-0 px-[inherit] text-ink-soft/55",
                        single && "truncate",
                    )}
                >
                    {placeholder}
                </span>
            )}
            <EditorContent editor={editor} />
            {page && <BlockHandle editor={editor} column={root} />}
            {!single && <SlashMenu editor={editor} />}
            {tags && <TagMenu editor={editor} />}
            <SelectionMenu editor={editor} blocks={page} bar={bar} />
        </RichTextRoot>
    );
    if (!bar) return field;
    return (
        <div
            className={cn(
                "flex flex-col",
                !bare && [controlClass, frameClass, "overflow-hidden px-0 py-0 font-sans font-normal"],
                className,
            )}
        >
            <FormatBar
                editor={editor}
                className={cn(page && "sticky top-0 z-10 -ms-2.5 w-[calc(100%+1.25rem)] bg-surface")}
            />
            {field}
        </div>
    );
}
