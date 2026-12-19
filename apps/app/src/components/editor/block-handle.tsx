import {
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    type PointerEvent as Press,
    type RefObject,
} from "react";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { CALLOUTS, type Callout } from "@ouvrage/shared";
import { Button } from "@ui-sdk/react/button";
import { matchesShortcut } from "@ui-sdk/core";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import {
    createMenuController,
    Menu,
    MenuContent,
    MenuGroup,
    MenuGroupLabel,
    MenuItem,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
} from "@ouvrage/ui/menu";
import { BLOCKS, blocksIn, type BlockName } from "@/components/common/rich-text/blocks";
import {
    blockAround,
    blocksAt,
    countBlocks,
    deleteBlocks,
    duplicateBlocks,
    markBlocks,
    moveBlocks,
    putBlocks,
    selectBlocks,
    selectedBlocks,
    turnBlocks,
    type Blocks,
} from "./block-moves";
import { foldedAt, setFolded, foldsOf } from "./folds";
import { scrollerOf, startDrag } from "./pointer-drag";
import { cellAt } from "./table-commands";

type Handle = { position: number; top: number };

const ITEMS = ["listItem", "taskItem"];

const ASK_MENU = "askmenu";
/** Opens the menu of what the caret is in: its block, or its row and column in a table. */
export const askForMenu = (editor: Editor) => void editor.view.dom.dispatchEvent(new Event(ASK_MENU));
/** Runs when that menu is asked for, with the keyboard or by `askForMenu`. */
export function onMenuAsked(editor: Editor, open: (event: Event) => void) {
    const { dom } = editor.view;
    const key = (event: KeyboardEvent) => matchesShortcut(event, "mod+/") && open(event);
    dom.addEventListener("keydown", key);
    dom.addEventListener(ASK_MENU, open);
    return () => {
        dom.removeEventListener("keydown", key);
        dom.removeEventListener(ASK_MENU, open);
    };
}

/** A new line under a block, with the list of what can go there. */
export function addBelow(editor: Editor, position: number) {
    const node = editor.state.doc.nodeAt(position)!;
    const item = ITEMS.includes(node.type.name);
    const empty = node.type.name === "paragraph" && !node.content.size;
    const at = empty ? position : blocksAt(editor.state, position).to;
    if (!empty) {
        const line = { type: "paragraph" };
        editor.commands.insertContentAt(at, item ? { type: node.type.name, content: [line] } : line);
    }
    // The menu only opens in a text that has the focus, which the chain's `focus()` gives a frame later.
    editor.view.focus();
    editor
        .chain()
        .setTextSelection(at + (item ? 2 : 1))
        .insertContent("/")
        .scrollIntoView()
        .run();
}

const handleClass = cn(
    // A finger has the bar under the text instead.
    "pointer-coarse:invisible",
    "flex h-7 cursor-pointer items-center justify-center rounded-md text-muted transition-colors outline-none",
    "hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ring data-open:bg-hover data-open:text-ink",
);

/** The block at a height of the window, wherever the pointer is in the column. */
function blockUnder(editor: Editor, y: number): number | undefined {
    const { view } = editor;
    const { left } = view.dom.getBoundingClientRect();
    // A little inside the text: list items start further in than paragraphs.
    const found = view.posAtCoords({ left: left + 30, top: y });
    if (!found) return;
    return blockAround(editor.state.doc, found.inside >= 0 ? Math.max(found.pos, found.inside) : found.pos);
}

/** Where the handle of a block goes; null on a change waiting to be settled. */
function handleOf(editor: Editor, column: HTMLElement, position: number): Handle | null | undefined {
    const node = editor.state.doc.nodeAt(position);
    const element = editor.view.nodeDOM(position);
    if (!node || !(element instanceof HTMLElement)) return;
    const table = node.type.name === "table";
    const line = element.matches("p, h1, h2, h3, h4")
        ? element
        : (element.querySelector("p, h1, h2, h3, h4") ?? element);
    if (line.matches(".change-old")) return null;
    const { lineHeight, paddingTop } = getComputedStyle(line);
    const top = (table ? (element.querySelector("table") ?? element) : line).getBoundingClientRect().top;
    const middle = table ? 18 : (Number.parseFloat(lineHeight) || 28) / 2 + Number.parseFloat(paddingTop);
    return { position, top: top - column.getBoundingClientRect().top + middle - 14 };
}

/** Where blocks would go if they were let go at a height: the nearest edge between two others. */
function landingAt(editor: Editor, { from }: Blocks, y: number) {
    const { view, state } = editor;
    const items = state.doc.resolve(from).depth > 0;
    const { left } = view.dom.getBoundingClientRect();
    const { top, bottom } = view.dom.getBoundingClientRect();
    const found = view.posAtCoords({ left: left + 30, top: Math.min(Math.max(y, top + 2), bottom - 2) });
    if (!found) return;
    const inside = found.inside >= 0 ? Math.max(found.pos, found.inside) : found.pos;
    const $inside = state.doc.resolve(Math.min(inside, state.doc.content.size));
    const block = items ? blockAround(state.doc, inside) : $inside.depth ? $inside.before(1) : inside;
    const node = block === undefined ? null : state.doc.nodeAt(block);
    const element = block === undefined ? null : view.nodeDOM(block);
    if (block === undefined || !node || !(element instanceof HTMLElement)) return;
    const box = element.getBoundingClientRect();
    const below = y > box.top + box.height / 2;
    // Under a folded heading is under all it hides.
    const end = foldedAt(state, block)?.end ?? block + node.nodeSize;
    return { position: below ? end : block, y: below ? box.bottom : box.top, x: box.left, width: box.width };
}

/**
 * Beside the block under the pointer: add one below, drag it, or press for what can be done with it. When several
 * blocks are selected it is about all of them, and about the hidden ones too under a folded heading.
 */
export function BlockHandle({
    editor,
    column,
    onAsk,
}: {
    editor: Editor;
    /** The positioned element the handle and the text are in. */
    column: RefObject<HTMLElement | null>;
    /** Asks the assistant about the blocks, where there is one. */
    onAsk?: () => void;
}) {
    const { t } = useTranslation();
    const [handle, setHandle] = useState<Handle>();
    const [open, setOpen] = useState(false);
    const [menu] = useState(() => createMenuController());
    const grip = useRef<HTMLButtonElement>(null);
    const [asked, setAsked] = useState<"first" | "popup" | null>(null);
    const [drop, setDrop] = useState<{ top: number; left: number; width: number }>();
    const dragging = useRef(false);

    const show = useEffectEvent((next: Handle | null | undefined) => {
        if (next === null) return setHandle(undefined);
        setHandle((shown) =>
            shown?.position === next?.position && shown?.top === next?.top ? shown : (next ?? shown),
        );
    });
    const openMenu = useEffectEvent((blocks: Blocks, position: number, focus: "first" | "popup") => {
        const next = handleOf(editor, column.current!, position);
        if (!next) return;
        setHandle(next);
        markBlocks(editor, blocks);
        setAsked(focus);
    });
    // The menu hangs from the handle, which the keyboard only brings up at this moment.
    useEffect(() => {
        if (!asked || !grip.current) return;
        setAsked(null);
        setOpen(true);
        void menu.open({ anchor: grip.current, focus: asked });
    }, [asked, menu]);

    useEffect(() => {
        const element = column.current!;
        const text = editor.view.dom;
        const onMove = ({ clientY, buttons, pointerType }: PointerEvent) => {
            if (pointerType === "touch" || open || buttons || dragging.current) return;
            const position = blockUnder(editor, clientY);
            if (position !== undefined) show(handleOf(editor, element, position));
        };
        const hide = () => !open && !dragging.current && setHandle(undefined);
        const onKey = (event: KeyboardEvent) => {
            if (!matchesShortcut(event, "mod+/")) hide();
        };
        const onAsked = (event: Event) => {
            const { selection, doc } = editor.state;
            const blocks = selectedBlocks(editor.state);
            if (!blocks || cellAt(doc, selection.from)) return;
            event.preventDefault();
            openMenu(blocks, blocks.from, "first");
        };
        element.addEventListener("pointermove", onMove);
        element.addEventListener("pointerleave", hide);
        text.addEventListener("keydown", onKey);
        const stop = onMenuAsked(editor, onAsked);
        return () => {
            element.removeEventListener("pointermove", onMove);
            element.removeEventListener("pointerleave", hide);
            text.removeEventListener("keydown", onKey);
            stop();
        };
    }, [editor, column, open]);

    // An edit made while nobody points moves the blocks: the handle waits for the pointer.
    useEffect(() => {
        const onUpdate = () =>
            setHandle((shown) => (shown && !editor.state.doc.nodeAt(shown.position) ? undefined : shown));
        editor.on("transaction", onUpdate);
        return () => void editor.off("transaction", onUpdate);
    }, [editor]);

    const line = drop && <div aria-hidden="true" className="drop-line" style={drop} />;
    const node = handle && editor.state.doc.nodeAt(handle.position);
    if (!handle || !node) return line;
    const { position } = handle;
    const kind = node.type.name;
    const blocks = blocksAt(editor.state, position);
    const count = countBlocks(editor.state, blocks);
    const plain = !["table", "horizontalRule"].includes(kind);
    const section = foldsOf(editor.state).sections.find(
        (item) => item.position === position && item.end > item.from,
    );
    const shut = section && foldedAt(editor.state, position);

    function close() {
        setOpen(false);
        markBlocks(editor, null);
    }

    function drag(event: Press) {
        const moved = blocksAt(editor.state, position);
        const box = column.current!;
        let landing: ReturnType<typeof landingAt>;
        startDrag(event, {
            scroller: scrollerOf(box),
            onStart: () => {
                dragging.current = true;
                markBlocks(editor, moved);
            },
            onMove: ({ clientY }) => {
                landing = landingAt(editor, moved, clientY);
                const around = box.getBoundingClientRect();
                const still = landing && landing.position >= moved.from && landing.position <= moved.to;
                setDrop(
                    landing && !still
                        ? {
                              top: landing.y - around.top - 1,
                              left: landing.x - around.left,
                              width: landing.width,
                          }
                        : undefined,
                );
            },
            onEnd: (dropped) => {
                dragging.current = false;
                setDrop(undefined);
                setHandle(undefined);
                markBlocks(editor, null);
                if (dropped && landing) putBlocks(editor, moved, landing.position);
            },
        });
    }

    return (
        <>
            {line}
            <div className="absolute start-0 flex" style={{ top: handle.top }} data-handle="">
                <Button
                    aria-label={t("editor.addBelow")}
                    title={t("editor.addBelow")}
                    onClick={() => addBelow(editor, position)}
                    className={cn(handleClass, "w-5.5")}
                >
                    <Icon name="add" />
                </Button>
                <Menu
                    controller={menu}
                    onOpenChange={(next) => {
                        if (!next) close();
                    }}
                >
                    <Button
                        ref={grip}
                        aria-haspopup="menu"
                        aria-expanded={open}
                        data-open={open ? "" : undefined}
                        aria-label={t("editor.blockMenu")}
                        title={t("editor.blockHint")}
                        onPointerDown={drag}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={({ detail }) => openMenu(blocks, position, detail > 0 ? "popup" : "first")}
                        className={cn(handleClass, "w-5 cursor-grab touch-none active:cursor-grabbing")}
                    >
                        <Icon name="grip" />
                    </Button>
                    <MenuContent
                        side="bottom"
                        align="start"
                        className="min-w-66"
                        finalFocus={() => editor.view.dom}
                    >
                        {count > 1 && (
                            <MenuGroup>
                                <MenuGroupLabel>{t("editor.blocksSelected", { count })}</MenuGroupLabel>
                            </MenuGroup>
                        )}
                        {plain && (
                            <>
                                {onAsk && (
                                    <MenuItem
                                        value="ask"
                                        className="min-h-9"
                                        onSelect={() => {
                                            selectBlocks(editor, blocks);
                                            onAsk();
                                        }}
                                    >
                                        <Icon name="chat" />
                                        {t("editor.askChange")}
                                    </MenuItem>
                                )}
                                <TurnInto
                                    editor={editor}
                                    onTurn={(name) => turnBlocks(editor, blocks, BLOCKS[name].turn)}
                                />
                            </>
                        )}
                        {kind === "blockquote" && count === 1 && (
                            <CalloutKind
                                kind={node.attrs.callout as Callout | null}
                                onKind={(callout) =>
                                    editor.view.dispatch(
                                        editor.state.tr.setNodeAttribute(position, "callout", callout),
                                    )
                                }
                            />
                        )}
                        {section && count === 1 && (
                            <MenuItem
                                value="fold"
                                shortcut="mod+."
                                className="min-h-9"
                                onSelect={() => setFolded(editor, [section], !shut)}
                            >
                                <Icon name="chevron-down" className={cn(!shut && "-rotate-90")} />
                                {t(shut ? "editor.folds.openHint" : "editor.folds.closeHint")}
                            </MenuItem>
                        )}
                        {plain && <MenuSeparator />}
                        <MenuItem
                            value="up"
                            shortcut="mod+shift+arrowup"
                            className="min-h-9"
                            onSelect={() => moveBlocks(editor, blocks, -1)}
                        >
                            <Icon name="arrow-up" />
                            {t("editor.moveUp")}
                        </MenuItem>
                        <MenuItem
                            value="down"
                            shortcut="mod+shift+arrowdown"
                            className="min-h-9"
                            onSelect={() => moveBlocks(editor, blocks, 1)}
                        >
                            <Icon name="arrow-up" className="rotate-180" />
                            {t("editor.moveDown")}
                        </MenuItem>
                        <MenuItem
                            value="duplicate"
                            shortcut="mod+d"
                            className="min-h-9"
                            onSelect={() => duplicateBlocks(editor, blocks)}
                        >
                            <Icon name="duplicate" />
                            {t("editor.duplicate")}
                        </MenuItem>
                        <MenuItem
                            value="delete"
                            destructive
                            className="min-h-9"
                            onSelect={() => deleteBlocks(editor, blocks)}
                        >
                            <Icon name="trash" />
                            {t(shut && count > 1 ? "editor.folds.delete" : "editor.delete")}
                        </MenuItem>
                    </MenuContent>
                </Menu>
            </div>
        </>
    );
}

function TurnInto({ editor, onTurn }: { editor: Editor; onTurn: (name: BlockName) => void }) {
    const { t } = useTranslation();
    return (
        <MenuSub>
            <MenuSubTrigger className="min-h-9">
                <Icon name="text" />
                {t("editor.turnIntoMenu")}
            </MenuSubTrigger>
            <MenuSubContent className="min-w-64">
                {blocksIn(editor.schema).map((name) => {
                    const { icon, ...block } = BLOCKS[name];
                    return (
                        <MenuItem
                            key={name}
                            value={name}
                            shortcut={"shortcut" in block ? block.shortcut : undefined}
                            className="min-h-9"
                            onSelect={() => onTurn(name)}
                        >
                            <Icon name={icon} />
                            {t(`editor.blocks.${name}`)}
                        </MenuItem>
                    );
                })}
            </MenuSubContent>
        </MenuSub>
    );
}

function CalloutKind({ kind, onKind }: { kind: Callout | null; onKind: (kind: Callout | null) => void }) {
    const { t } = useTranslation();
    return (
        <MenuSub>
            <MenuSubTrigger className="min-h-9">
                <Icon name="callout" />
                {t("editor.callouts.kind")}
            </MenuSubTrigger>
            <MenuSubContent>
                <MenuRadioGroup
                    value={kind ?? "quote"}
                    onValueChange={(value) => onKind(CALLOUTS.find((name) => name === value) ?? null)}
                >
                    {(["quote", ...CALLOUTS] as const).map((name) => (
                        <MenuRadioItem key={name} value={name} closeOnSelect className="min-h-9">
                            {name === "quote" ? t("editor.blocks.quote") : t(`editor.callouts.${name}`)}
                        </MenuRadioItem>
                    ))}
                </MenuRadioGroup>
            </MenuSubContent>
        </MenuSub>
    );
}
