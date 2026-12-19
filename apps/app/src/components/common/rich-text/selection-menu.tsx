import { useEffect, useEffectEvent, useRef, useState, type FormEvent, type RefObject } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { NodeSelection } from "@tiptap/pm/state";
import { CellSelection } from "@tiptap/pm/tables";
import { useTranslation } from "react-i18next";
import { tagTarget } from "@ouvrage/shared";
import { ariaKeyshortcuts, formatShortcut } from "@ui-sdk/react/shortcuts";
import { matchesShortcut } from "@ui-sdk/core";
import { Button } from "@ouvrage/ui/button";
import { Icon, type IconName } from "@ouvrage/ui/icon";
import { Input } from "@ouvrage/ui/input";
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "@ouvrage/ui/menu";
import { barAnchor } from "@ouvrage/ui/popup";
import { Toolbar, ToolbarButton, ToolbarSeparator, ToolbarToggle } from "@ouvrage/ui/toolbar";
import { openLink } from "./links";
import { blockAt, BLOCKS, blocksIn, type BlockName } from "./blocks";

/** Dispatch "hide" under this name to close it. */
export const MENU = "selectionMenu";

const ASK_LINK = "asklink";
/** Opens the form for a link on what is selected, or on the word at the caret. */
export const askForLink = (editor: Editor) => void editor.view.dom.dispatchEvent(new Event(ASK_LINK));

export const MARKS = [
    ["bold", "mod+b", (editor) => editor.chain().focus().toggleBold().run()],
    ["italic", "mod+i", (editor) => editor.chain().focus().toggleItalic().run()],
    ["strike", "mod+shift+s", (editor) => editor.chain().focus().toggleStrike().run()],
    ["code", "mod+e", (editor) => editor.chain().focus().toggleCode().run()],
] as const satisfies readonly (readonly [IconName, string, (editor: Editor) => void])[];

/** The box the text scrolls in, so that the menu scrolls along. */
function scrollerOf(editor: Editor): HTMLElement {
    let box = editor.view.dom.closest(".rich-text")?.parentElement;
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    return box ?? document.body;
}

/** The word the caret is in, as what it has before and after. */
function wordAt({ state }: Editor) {
    const { $from } = state.selection;
    const text = $from.parent.textBetween(0, $from.parent.content.size, undefined, "\ufffc");
    const [before] = /[\p{L}\p{N}_-]*$/u.exec(text.slice(0, $from.parentOffset))!;
    const [after] = /^[\p{L}\p{N}_-]*/u.exec(text.slice($from.parentOffset))!;
    return before || after ? { before, after } : null;
}

export const canLink = (editor: Editor) =>
    !editor.state.selection.empty || editor.isActive("link") || wordAt(editor) !== null;

/** Selects what a link at the caret would be put on: the link there, or the word. */
function selectForLink(editor: Editor): boolean {
    const { empty, $from } = editor.state.selection;
    if (!empty) return true;
    if (editor.isActive("link")) return editor.chain().focus().extendMarkRange("link").run();
    const word = wordAt(editor);
    if (!word) return false;
    const { before, after } = word;
    return editor
        .chain()
        .focus()
        .setTextSelection({ from: $from.pos - before.length, to: $from.pos + after.length })
        .run();
}

/** Over selected text: how it looks, and in a document also what it is and asking the assistant to change it. */
export function SelectionMenu({
    editor,
    scroller,
    onAsk,
    blocks = true,
    bar = false,
}: {
    editor: Editor;
    scroller?: RefObject<HTMLElement | null>;
    onAsk?: () => void;
    blocks?: boolean;
    /** A bar always shows the rest: only the form for a link comes up here. */
    bar?: boolean;
}) {
    const { t } = useTranslation();
    const [linking, setLinking] = useState(false);
    const address = useRef<HTMLInputElement>(null);
    const state = useEditorState({
        editor,
        selector: ({ editor }) => ({
            block: blockAt(editor),
            bold: editor.isActive("bold"),
            italic: editor.isActive("italic"),
            strike: editor.isActive("strike"),
            code: editor.isActive("code"),
            link: (editor.getAttributes("link").href as string | undefined) ?? "",
            isLink: editor.isActive("link"),
            inTable: editor.isActive("table"),
        }),
    });

    const link = () => selectForLink(editor) && setLinking(true);
    const onKey = useEffectEvent((event: KeyboardEvent) => {
        if (!editor.isEditable || !matchesShortcut(event, "mod+k")) return;
        event.preventDefault();
        event.stopPropagation();
        link();
    });
    const onLink = useEffectEvent(() => editor.isEditable && link());
    useEffect(() => {
        const { dom } = editor.view;
        const key = (event: KeyboardEvent) => onKey(event);
        const ask = () => onLink();
        dom.addEventListener("keydown", key);
        dom.addEventListener(ASK_LINK, ask);
        return () => {
            dom.removeEventListener("keydown", key);
            dom.removeEventListener(ASK_LINK, ask);
        };
    }, [editor]);

    function ask() {
        onAsk?.();
        // It stays open on a press inside it, though the focus has gone to the assistant.
        editor.view.dispatch(editor.state.tr.setMeta(MENU, "hide"));
    }

    const turnInto = useRef<HTMLButtonElement>(null);
    const appendTo = () => scroller?.current ?? scrollerOf(editor);
    return (
        <>
            <LinkMenu editor={editor} href={state.link} appendTo={appendTo} onEdit={link} />
            <BubbleMenu
                editor={editor}
                pluginKey={MENU}
                updateDelay={120}
                appendTo={appendTo}
                className="z-20"
                options={{
                    placement: "top-start",
                    offset: 8,
                    // A form that came up before its box was shown couldn't take the focus.
                    onShow: () => address.current?.focus(),
                    onHide: () => setLinking(false),
                }}
                shouldShow={({ editor, element, state, from, to }) =>
                    editor.isEditable &&
                    !state.selection.empty &&
                    !(state.selection instanceof NodeSelection) &&
                    // Whole rows and columns have the menu of their handle, and this one would hide the row above.
                    !(
                        state.selection instanceof CellSelection &&
                        (state.selection.isRowSelection() || state.selection.isColSelection())
                    ) &&
                    state.doc.textBetween(from, to).trim() !== "" &&
                    (editor.view.hasFocus() || element.contains(document.activeElement))
                }
            >
                {linking ? (
                    <LinkForm
                        editor={editor}
                        href={state.link}
                        input={address}
                        onDone={() => setLinking(false)}
                    />
                ) : bar ? null : (
                    // A press must not take the selection, and with it what the buttons act on.
                    <Toolbar
                        aria-label={t("editor.formatting")}
                        onMouseDown={(event) => event.preventDefault()}
                    >
                        {onAsk && (
                            <>
                                <ToolbarButton className="px-2.5 text-ink" onClick={ask}>
                                    <Icon name="chat" />
                                    {t("editor.askChange")}
                                </ToolbarButton>
                                <ToolbarSeparator />
                            </>
                        )}
                        {blocks && !state.inTable && (
                            <Menu>
                                <ToolbarButton
                                    ref={turnInto}
                                    render={<MenuTrigger />}
                                    aria-label={t("editor.turnInto", {
                                        name: t(`editor.blocks.${state.block}`),
                                    })}
                                    className="gap-0.5"
                                >
                                    <Icon name={BLOCKS[state.block].icon} />
                                    <Icon name="chevron-down" className="size-4 text-muted" />
                                </ToolbarButton>
                                <MenuContent
                                    align="start"
                                    anchor={barAnchor(() => turnInto.current)}
                                    className="min-w-52"
                                >
                                    <MenuRadioGroup
                                        value={state.block}
                                        onValueChange={(value) =>
                                            BLOCKS[value as BlockName].turn(editor.chain().focus()).run()
                                        }
                                    >
                                        {blocksIn(editor.schema).map((name) => (
                                            <MenuRadioItem
                                                key={name}
                                                value={name}
                                                closeOnSelect
                                                className="min-h-9"
                                            >
                                                <Icon name={BLOCKS[name].icon} />
                                                {t(`editor.blocks.${name}`)}
                                            </MenuRadioItem>
                                        ))}
                                    </MenuRadioGroup>
                                </MenuContent>
                            </Menu>
                        )}
                        {MARKS.map(([name, keys, toggle]) => (
                            <ToolbarToggle
                                key={name}
                                aria-label={t(`editor.marks.${name}`)}
                                aria-keyshortcuts={ariaKeyshortcuts(keys)}
                                title={`${t(`editor.marks.${name}`)} (${formatShortcut(keys)})`}
                                pressed={state[name]}
                                onPressedChange={() => toggle(editor)}
                                className="w-8.5 px-0"
                            >
                                <Icon name={name} />
                            </ToolbarToggle>
                        ))}
                        <ToolbarToggle
                            aria-label={t("editor.marks.link")}
                            aria-keyshortcuts={ariaKeyshortcuts("mod+k")}
                            title={`${t("editor.marks.link")} (${formatShortcut("mod+k")})`}
                            pressed={state.isLink}
                            onPressedChange={link}
                            className="w-8.5 px-0"
                        >
                            <Icon name="link" />
                        </ToolbarToggle>
                    </Toolbar>
                )}
            </BubbleMenu>
        </>
    );
}

/** Over a link the caret is in: where it leads, and what can be done with it. */
function LinkMenu({
    editor,
    href,
    appendTo,
    onEdit,
}: {
    editor: Editor;
    href: string;
    appendTo: () => HTMLElement;
    onEdit: () => void;
}) {
    const { t } = useTranslation();
    const button = (icon: IconName, label: string, onClick: () => void) => (
        <ToolbarButton aria-label={label} title={label} className="w-8.5 px-0" onClick={onClick}>
            <Icon name={icon} />
        </ToolbarButton>
    );
    return (
        <BubbleMenu
            editor={editor}
            pluginKey="linkMenu"
            updateDelay={120}
            appendTo={appendTo}
            className="z-20"
            options={{ placement: "bottom-start", offset: 6 }}
            shouldShow={({ editor, element, state }) =>
                editor.isEditable &&
                state.selection.empty &&
                editor.isActive("link") &&
                !tagTarget((editor.getAttributes("link").href as string | undefined) ?? "") &&
                (editor.view.hasFocus() || element.contains(document.activeElement))
            }
        >
            <Toolbar aria-label={t("editor.marks.link")} onMouseDown={(event) => event.preventDefault()}>
                <span className="max-w-64 truncate ps-2.5 pe-1.5 text-sm font-medium text-ink-soft">
                    {href.replace(/^https?:\/\//i, "")}
                </span>
                {button("open-link", t("editor.openLink"), () => openLink(href))}
                {button("pencil", t("editor.editLink"), onEdit)}
                {button("trash", t("editor.removeLink"), () =>
                    editor.chain().focus().extendMarkRange("link").unsetLink().run(),
                )}
            </Toolbar>
        </BubbleMenu>
    );
}

function LinkForm({
    editor,
    href,
    input,
    onDone,
}: {
    editor: Editor;
    href: string;
    input: RefObject<HTMLInputElement | null>;
    onDone: () => void;
}) {
    const { t } = useTranslation();
    const [address, setAddress] = useState(href);
    const finish = (url: string) => {
        const chain = editor.chain().focus().extendMarkRange("link");
        if (url) chain.setLink({ href: url }).run();
        else chain.unsetLink().run();
        onDone();
    };
    function submit(event: FormEvent) {
        event.preventDefault();
        // The text may itself be in a form.
        event.stopPropagation();
        const url = address.trim();
        finish(url && !/^[a-z]+:/i.test(url) ? `https://${url}` : url);
    }
    return (
        <form
            onSubmit={submit}
            onKeyDown={(event) => {
                if (event.key !== "Escape") return;
                event.stopPropagation();
                onDone();
                editor.commands.focus();
            }}
            className="flex w-max items-center gap-1 rounded-card border border-edge bg-surface p-1 shadow-float"
        >
            <Input
                ref={input}
                autoFocus
                aria-label={t("editor.linkAddress")}
                placeholder="https://example.com"
                value={address}
                onValueChange={setAddress}
                className="h-8.5 w-64 border-0 px-2.5 text-sm tracking-normal focus-visible:ring-0"
            />
            {href && (
                <Button
                    variant="ghost"
                    className="h-8.5 px-3 text-sm tracking-normal"
                    onClick={() => finish("")}
                >
                    {t("editor.removeLink")}
                </Button>
            )}
            <Button type="submit" className="h-8.5 px-3 text-sm tracking-normal">
                {t("editor.setLink")}
            </Button>
        </form>
    );
}
