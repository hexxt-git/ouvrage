import {
    useEffect,
    useEffectEvent,
    useState,
    type PointerEvent as Press,
    type ReactNode,
    type RefObject,
} from "react";
import { CellSelection } from "@tiptap/pm/tables";
import type { Transaction } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { Button } from "@ui-sdk/react/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon, type IconName } from "@ouvrage/ui/icon";
import {
    createMenuController,
    Menu,
    MenuCheckboxItem,
    MenuContent,
    MenuItem,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
} from "@ouvrage/ui/menu";
import { COLUMN_MIN } from "@/components/common/rich-text/content";
import { MENU } from "@/components/common/rich-text/selection-menu";
import { onMenuAsked } from "./block-handle";
import { scrollerOf, startDrag } from "./pointer-drag";
import {
    alignOf,
    alignSpan,
    cellAt,
    clearSpan,
    duplicateSpan,
    hasHeader,
    insertAt,
    measureWidths,
    moveSpan,
    removeSpan,
    selectedSpan,
    selectSpan,
    setHeader,
    setWidths,
    stepWidth,
    tableAt,
    type Align,
    type Axis,
    type Span,
    type TableAt,
} from "./table-commands";

type Edge = { start: number; size: number };
/** A table on the screen, measured from the corner of the area its handles are in. */
type Shape = {
    position: number;
    /** What of it can be seen: a wide one scrolls inside itself. */
    left: number;
    top: number;
    width: number;
    height: number;
    rows: Edge[];
    columns: Edge[];
    /** Whether its last column is in sight. */
    endShown: boolean;
};
/** Where the pointer is in it, and the column whose right edge it is on. */
type Pointed = Shape & { row: number; column: number; edge: number | null };

type Opened = {
    position: number;
    row?: Span;
    column?: Span;
    header: boolean;
    align: Align | null;
    size: { row: number; column: number };
};

/** How far around a table its handles stay, and how near a column's edge is on it. */
const AROUND = 26;
const NEAR = 5;

const gripClass = cn(
    "absolute z-10 flex cursor-grab touch-none items-center justify-center rounded-[5px] border border-edge bg-surface text-muted",
    "transition-colors outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing",
    "aria-expanded:bg-brand aria-expanded:text-ink",
);
const barClass = cn(
    "absolute z-10 flex cursor-pointer items-center justify-center rounded-[5px] bg-raised text-muted transition-colors outline-none",
    "hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ring",
);

function shapeOf(editor: Editor, area: HTMLElement, position: number): Shape | null {
    const wrapper = editor.view.nodeDOM(position);
    const table = wrapper instanceof HTMLElement ? wrapper.querySelector("table") : null;
    if (!table || !editor.state.doc.nodeAt(position)) return null;
    const origin = area.getBoundingClientRect();
    const seen = (wrapper as HTMLElement).getBoundingClientRect();
    const box = table.getBoundingClientRect();
    const [left, right] = [Math.max(seen.left, box.left), Math.min(seen.right, box.right)];
    return {
        position,
        left: left - origin.left,
        top: box.top - origin.top,
        width: right - left,
        height: box.height,
        rows: [...table.rows].map((row) => {
            const { top, height } = row.getBoundingClientRect();
            return { start: top - origin.top, size: height };
        }),
        columns: [...(table.rows[0]?.cells ?? [])].map((cell) => {
            const rect = cell.getBoundingClientRect();
            return { start: rect.left - origin.left, size: rect.width };
        }),
        endShown: box.right <= seen.right + 1,
    };
}

/** Which of the rows or columns a place is in, the nearest one when it is outside. */
function indexAt(edges: Edge[], place: number) {
    const index = edges.findIndex(({ start, size }) => place < start + size);
    return index < 0 ? edges.length - 1 : index;
}

/** The part of a column that is in sight. */
function seenPart({ start, size }: Edge, { left, width }: Shape) {
    const from = Math.max(start, left);
    return { left: from, width: Math.min(start + size, left + width) - from };
}

/** The table under the pointer; not one in a change that waits to be settled. */
function tableUnder(editor: Editor, target: EventTarget | null): number | null {
    const wrapper = target instanceof Element ? target.closest(".tableWrapper") : null;
    const cell = wrapper?.querySelector("td, th");
    if (!cell || !editor.view.dom.contains(cell) || cell.closest(".change-host, .change-old")) return null;
    return cellAt(editor.state.doc, editor.view.posAtDOM(cell, 0))?.position ?? null;
}

/**
 * On the edges of the table under the pointer: a handle for its row and its column, to drag or to press for what can be
 * done with them; its columns' edges, to pull; and what adds a row or a column at the end. The keyboard opens the same
 * menu from the cell the caret is in.
 */
export function TableHandles({
    editor,
    column: area,
}: {
    editor: Editor;
    column: RefObject<HTMLElement | null>;
}) {
    const { t } = useTranslation();
    const [pointed, setPointed] = useState<Pointed | null>(null);
    const [opened, setOpened] = useState<Opened | null>(null);
    const [menu] = useState(() => createMenuController());
    const [drop, setDrop] = useState<{ axis: Axis; at: number } | null>(null);
    const [busy, setBusy] = useState(false);

    function openMenu(at: TableAt, spans: { row?: Span; column?: Span }, anchor: DOMRect) {
        setOpened({
            ...spans,
            position: at.position,
            header: hasHeader(at),
            align: spans.column ? alignOf(at, spans.column.from) : null,
            size: { row: at.map.height, column: at.map.width },
        });
        const focus = spans.row && spans.column ? "first" : "popup";
        void menu.open({ anchor: { getBoundingClientRect: () => anchor }, focus });
    }

    const onMove = useEffectEvent((event: PointerEvent) => {
        if (event.pointerType === "touch" || opened || busy || event.buttons) return;
        const { left, top } = area.current!.getBoundingClientRect();
        const [x, y] = [event.clientX - left, event.clientY - top];
        const position = tableUnder(editor, event.target) ?? pointed?.position;
        const shape = position === undefined ? null : shapeOf(editor, area.current!, position);
        const near =
            shape &&
            x > shape.left - AROUND &&
            x < shape.left + shape.width + AROUND &&
            y > shape.top - AROUND &&
            y < shape.top + shape.height + AROUND;
        if (!near) return setPointed(null);
        const inside = y > shape.top && y < shape.top + shape.height;
        const edge = shape.columns.findIndex(({ start, size }) => Math.abs(start + size - x) <= NEAR);
        setPointed({
            ...shape,
            row: indexAt(shape.rows, y),
            column: indexAt(shape.columns, x),
            edge: inside && edge >= 0 ? edge : null,
        });
    });
    const measureAgain = useEffectEvent(() => {
        if (!pointed || busy || editor.isDestroyed) return;
        const shape = tableAt(editor.state.doc, Math.min(pointed.position, editor.state.doc.content.size))
            ? shapeOf(editor, area.current!, pointed.position)
            : null;
        if (!shape) return setPointed(null);
        const { row, column } = pointed;
        setPointed({
            ...shape,
            row: Math.min(row, shape.rows.length - 1),
            column: Math.min(column, shape.columns.length - 1),
            edge: null,
        });
    });
    const onLeave = useEffectEvent(() => {
        if (!opened && !busy) setPointed(null);
    });
    const onKey = useEffectEvent((event: KeyboardEvent) => {
        if (!event.metaKey && !event.ctrlKey && !opened) setPointed(null);
    });
    const onAsked = useEffectEvent((event: Event) => {
        const row = selectedSpan(editor.state, "row");
        const column = selectedSpan(editor.state, "column");
        if (!row || !column) return;
        event.preventDefault();
        const { left, top, bottom } = editor.view.coordsAtPos(editor.state.selection.head);
        openMenu(row, { row: row.span, column: column.span }, new DOMRect(left, top, 1, bottom - top));
    });

    useEffect(() => {
        const element = area.current!;
        const text = editor.view.dom;
        let frame = 0;
        const soon = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(measureAgain);
        };
        const move = (event: PointerEvent) => onMove(event);
        const key = (event: KeyboardEvent) => onKey(event);
        const leave = () => onLeave();
        element.addEventListener("pointermove", move);
        element.addEventListener("pointerleave", leave);
        element.addEventListener("scroll", soon, true);
        text.addEventListener("keydown", key);
        const stop = onMenuAsked(editor, (event) => onAsked(event));
        editor.on("transaction", soon);
        return () => {
            cancelAnimationFrame(frame);
            element.removeEventListener("pointermove", move);
            element.removeEventListener("pointerleave", leave);
            element.removeEventListener("scroll", soon, true);
            text.removeEventListener("keydown", key);
            stop();
            editor.off("transaction", soon);
        };
    }, [editor, area]);

    // The menu takes the focus, which the one over the selection doesn't notice: both are in the same box.
    useEffect(() => {
        if (opened) editor.view.dispatch(editor.state.tr.setMeta(MENU, "hide"));
    }, [editor, opened]);

    /** Runs a change of the table at a position, as one step to undo. */
    function change(position: number, run: (tr: Transaction, at: TableAt) => unknown) {
        const { tr, doc } = editor.state;
        const at = tableAt(doc, position);
        if (at && run(tr, at) !== false && (tr.docChanged || tr.selectionSet))
            editor.view.dispatch(tr.scrollIntoView());
        editor.view.focus();
    }

    /** The row or column under a handle, or all the selected ones when it is one of them. */
    function spanAt(axis: Axis, index: number): Span {
        const { selection } = editor.state;
        const selected = selection instanceof CellSelection ? selectedSpan(editor.state, axis) : null;
        const whole =
            selection instanceof CellSelection &&
            (axis === "row" ? selection.isRowSelection() : selection.isColSelection());
        return whole &&
            selected?.position === pointed?.position &&
            index >= selected!.span.from &&
            index <= selected!.span.to
            ? selected!.span
            : { axis, from: index, to: index };
    }

    function press(event: Press, axis: Axis, index: number) {
        if (!pointed) return;
        const { position } = pointed;
        const span = spanAt(axis, index);
        let target: number | null = null;
        startDrag(event, {
            scroller: scrollerOf(area.current!),
            onStart: () => {
                setBusy(true);
                change(position, (tr, at) => selectSpan(tr, at, span));
            },
            onMove: ({ clientX, clientY }) => {
                const shape = shapeOf(editor, area.current!, position);
                const at = tableAt(editor.state.doc, position);
                if (!shape || !at) return;
                const origin = area.current!.getBoundingClientRect();
                const edges = axis === "row" ? shape.rows : shape.columns;
                const place = axis === "row" ? clientY - origin.top : clientX - origin.left;
                const under = indexAt(edges, place);
                const goal = under + (place > edges[under]!.start + edges[under]!.size / 2 ? 1 : 0);
                const fixed = axis === "row" && hasHeader(at) && (span.from === 0 || goal === 0);
                target = fixed || (goal >= span.from && goal <= span.to + 1) ? null : goal;
                const last = edges.at(-1)!;
                setPointed({ ...shape, row: pointed.row, column: pointed.column, edge: null });
                setDrop(
                    target === null ? null : { axis, at: edges[target]?.start ?? last.start + last.size },
                );
            },
            onEnd: (dropped) => {
                setBusy(false);
                setDrop(null);
                setPointed(null);
                if (dropped && target !== null) change(position, (tr, at) => moveSpan(tr, at, span, target!));
            },
        });
    }

    function openFrom(axis: Axis, index: number, element: Element) {
        if (!pointed) return;
        const span = spanAt(axis, index);
        change(pointed.position, (tr, at) => selectSpan(tr, at, span));
        const at = tableAt(editor.state.doc, pointed.position);
        if (at) openMenu(at, { [axis]: span }, element.getBoundingClientRect());
    }

    function resize(event: Press) {
        if (!pointed || pointed.edge === null) return;
        event.preventDefault();
        const { position, edge } = pointed;
        const at = tableAt(editor.state.doc, position);
        const table = (editor.view.nodeDOM(position) as HTMLElement | null)?.querySelector("table");
        if (!at || !table) return;
        const widths = measureWidths(editor, at);
        const from = widths[edge]!;
        const columns = [...table.querySelectorAll("col")];
        const before = [table, ...columns].map(({ style }) => style.cssText);
        // Shown on the page alone until it is let go: the editor leaves a table's column elements to its view.
        const show = () => {
            table.style.minWidth = "";
            table.style.width = `${widths.reduce((sum, width) => sum + width, 0)}px`;
            columns.forEach(({ style }, index) => (style.cssText = `width: ${widths[index]}px`));
            const shape = shapeOf(editor, area.current!, position);
            if (shape) setPointed({ ...shape, row: pointed.row, column: edge, edge });
        };
        startDrag(event, {
            cursor: "col-resize",
            onStart: () => setBusy(true),
            onMove: ({ clientX }) => {
                widths[edge] = Math.max(COLUMN_MIN, Math.round(from + clientX - event.clientX));
                show();
            },
            onEnd: (dropped) => {
                setBusy(false);
                setPointed(null);
                [table, ...columns].forEach(({ style }, index) => (style.cssText = before[index]!));
                if (dropped) change(position, (tr) => setWidths(tr, position, widths));
            },
        });
    }

    const grip = (axis: Axis, index: number) => ({
        "data-table-grip": "",
        "aria-label": t(`editor.table.${axis}`, { number: index + 1 }),
        title: t("editor.blockHint"),
        "aria-haspopup": "menu" as const,
        "aria-expanded": Boolean(opened?.[axis] && !(opened.row && opened.column)),
        // The caret's own menu is for the keyboard; tabbing from the text doesn't come here.
        tabIndex: -1,
        onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault(),
        onPointerDown: (event: Press) => press(event, axis, index),
        onClick: ({ currentTarget }: { currentTarget: Element }) => openFrom(axis, index, currentTarget),
    });

    const shown = pointed;
    const column = shown?.columns[shown.column];
    const row = shown?.rows[shown.row];
    const across = shown && column ? seenPart(column, shown) : undefined;
    const edge = shown && shown.edge !== null ? shown.columns[shown.edge] : undefined;

    return (
        <>
            {shown && row && (
                <Button
                    {...grip("row", shown.row)}
                    className={cn(gripClass, "w-4")}
                    style={{ left: shown.left - 8, top: row.start + row.size / 2 - 12, height: 24 }}
                >
                    <Icon name="grip" className="size-3.5" />
                </Button>
            )}
            {shown && across && across.width > 24 && (
                <Button
                    {...grip("column", shown.column)}
                    className={cn(gripClass, "h-4")}
                    style={{ left: across.left + across.width / 2 - 12, top: shown.top - 8, width: 24 }}
                >
                    <Icon name="grip" className="size-3.5 rotate-90" />
                </Button>
            )}
            {shown && !busy && shown.row === shown.rows.length - 1 && (
                <Button
                    aria-label={t("editor.table.addRow")}
                    title={t("editor.table.addRow")}
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => change(shown.position, (tr, at) => insertAt(tr, at, "row", at.map.height))}
                    className={cn(barClass, "h-4")}
                    style={{ left: shown.left, top: shown.top + shown.height + 3, width: shown.width }}
                >
                    <Icon name="add" className="size-3.5" />
                </Button>
            )}
            {shown && !busy && shown.endShown && shown.column === shown.columns.length - 1 && (
                <Button
                    aria-label={t("editor.table.addColumn")}
                    title={t("editor.table.addColumn")}
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() =>
                        change(shown.position, (tr, at) => insertAt(tr, at, "column", at.map.width))
                    }
                    className={cn(barClass, "w-4")}
                    style={{ left: shown.left + shown.width + 3, top: shown.top, height: shown.height }}
                >
                    <Icon name="add" className="size-3.5" />
                </Button>
            )}
            {shown && edge && edge.start + edge.size <= shown.left + shown.width + 1 && (
                <div
                    aria-hidden="true"
                    title={t("editor.table.resize")}
                    data-table-edge=""
                    onPointerDown={resize}
                    onMouseDown={(event) => event.preventDefault()}
                    onDoubleClick={() =>
                        change(shown.position, (tr, at) =>
                            setWidths(tr, at.position, Array(at.map.width).fill(null)),
                        )
                    }
                    className="absolute z-10 flex w-2.5 cursor-col-resize touch-none justify-center"
                    style={{ left: edge.start + edge.size - 5, top: shown.top, height: shown.height }}
                >
                    <span className="w-0.5 bg-link" />
                </div>
            )}
            {shown && drop && (
                <div
                    aria-hidden="true"
                    className="drop-line"
                    style={
                        drop.axis === "row"
                            ? { left: shown.left, top: drop.at - 1, width: shown.width }
                            : { left: drop.at - 1, top: shown.top, width: 2, height: shown.height }
                    }
                />
            )}
            <Menu
                controller={menu}
                onOpenChange={(next) => {
                    if (next) return;
                    setOpened(null);
                    setPointed(null);
                }}
            >
                <MenuContent
                    aria-label={t("editor.table.menu")}
                    side="bottom"
                    align="start"
                    className="min-w-62"
                    finalFocus={() => editor.view.dom}
                >
                    {opened && <TableMenu editor={editor} opened={opened} change={change} />}
                </MenuContent>
            </Menu>
        </>
    );
}

function TableMenu({
    editor,
    opened,
    change,
}: {
    editor: Editor;
    opened: Opened;
    change: (position: number, run: (tr: Transaction, at: TableAt) => unknown) => void;
}) {
    const { t } = useTranslation();
    const { position, row, column, header, align, size } = opened;

    const item = (
        value: string,
        icon: IconName,
        label: string,
        run: (tr: Transaction, at: TableAt) => unknown,
        more: { disabled?: boolean; destructive?: boolean; shortcut?: string; turn?: string } = {},
    ) => {
        const { turn, ...props } = more;
        return (
            <MenuItem
                key={value}
                value={value}
                className="min-h-9"
                onSelect={() => change(position, run)}
                {...props}
            >
                <Icon name={icon} className={turn} />
                {label}
            </MenuItem>
        );
    };
    const step = (value: string, icon: IconName, way: 1 | -1) => (
        <MenuItem
            value={value}
            className="min-h-9"
            closeOnSelect={false}
            onSelect={() => {
                const at = tableAt(editor.state.doc, position);
                if (at && column) stepWidth(editor, at, column, way);
            }}
        >
            <Icon name={icon} />
            {t(`editor.table.${value as "wider" | "narrower"}`)}
        </MenuItem>
    );

    const top = header ? 1 : 0;
    const rowItems = row && (
        <>
            {item(
                "above",
                "row-above",
                t("editor.table.rowAbove"),
                (tr, at) => insertAt(tr, at, "row", row.from),
                {
                    disabled: row.from < top,
                },
            )}
            {item(
                "below",
                "row-below",
                t("editor.table.rowBelow"),
                (tr, at) => insertAt(tr, at, "row", row.to + 1),
                {
                    shortcut: "mod+enter",
                },
            )}
            <MenuSeparator />
            {item("up", "arrow-up", t("editor.moveUp"), (tr, at) => moveSpan(tr, at, row, row.from - 1), {
                disabled: row.from <= top,
                shortcut: "mod+shift+arrowup",
            })}
            {item("down", "arrow-up", t("editor.moveDown"), (tr, at) => moveSpan(tr, at, row, row.to + 2), {
                disabled: row.from < top || row.to >= size.row - 1,
                shortcut: "mod+shift+arrowdown",
                turn: "rotate-180",
            })}
            {item("duplicate", "duplicate", t("editor.duplicate"), (tr, at) => duplicateSpan(tr, at, row))}
            {item("clear", "clear", t("editor.table.clear"), (tr, at) => clearSpan(tr, at, row))}
            {item(
                "delete",
                "trash",
                t("editor.table.deleteRow", { count: row.to - row.from + 1 }),
                (tr, at) => removeSpan(tr, at, row),
                { destructive: true },
            )}
        </>
    );
    const columnItems = column && (
        <>
            <MenuRadioGroup
                value={align ?? "left"}
                aria-label={t("editor.table.align")}
                onValueChange={(value) =>
                    change(position, (tr, at) =>
                        alignSpan(tr, at, column, value === "left" ? null : (value as Align)),
                    )
                }
            >
                {(["left", "center", "right"] as const).map((way) => (
                    <MenuRadioItem key={way} value={way} closeOnSelect className="min-h-9">
                        <Icon name={`align-${way}`} />
                        {t(`editor.table.aligns.${way}`)}
                    </MenuRadioItem>
                ))}
            </MenuRadioGroup>
            <MenuSeparator />
            {item("before", "column-before", t("editor.table.columnBefore"), (tr, at) =>
                insertAt(tr, at, "column", column.from),
            )}
            {item("after", "column-after", t("editor.table.columnAfter"), (tr, at) =>
                insertAt(tr, at, "column", column.to + 1),
            )}
            <MenuSeparator />
            {step("wider", "add", 1)}
            {step("narrower", "minus", -1)}
            {item("even", "even-columns", t("editor.table.even"), (tr, at) =>
                setWidths(tr, at.position, Array(at.map.width).fill(null)),
            )}
            <MenuSeparator />
            {item(
                "before-move",
                "arrow-up",
                t("editor.table.moveLeft"),
                (tr, at) => moveSpan(tr, at, column, column.from - 1),
                {
                    disabled: column.from === 0,
                    turn: "-rotate-90",
                },
            )}
            {item(
                "after-move",
                "arrow-up",
                t("editor.table.moveRight"),
                (tr, at) => moveSpan(tr, at, column, column.to + 2),
                {
                    disabled: column.to >= size.column - 1,
                    turn: "rotate-90",
                },
            )}
            {item("duplicate", "duplicate", t("editor.duplicate"), (tr, at) => duplicateSpan(tr, at, column))}
            {item("clear", "clear", t("editor.table.clear"), (tr, at) => clearSpan(tr, at, column))}
            {item(
                "delete",
                "trash",
                t("editor.table.deleteColumn", { count: column.to - column.from + 1 }),
                (tr, at) => removeSpan(tr, at, column),
                { destructive: true },
            )}
        </>
    );
    const headerItem = (
        <MenuCheckboxItem
            value="header"
            checked={header}
            closeOnSelect
            className="min-h-9"
            onCheckedChange={(next) => change(position, (tr, at) => setHeader(tr, at, next))}
        >
            <Icon name="header-row" />
            {t("editor.table.header")}
        </MenuCheckboxItem>
    );
    const sub = (name: "rowMenu" | "columnMenu", icon: IconName, items: ReactNode) => (
        <MenuSub>
            <MenuSubTrigger className="min-h-9">
                <Icon name={icon} />
                {t(`editor.table.${name}`)}
            </MenuSubTrigger>
            <MenuSubContent className="min-w-62">{items}</MenuSubContent>
        </MenuSub>
    );

    if (row && column)
        return (
            <>
                {sub("rowMenu", "row-below", rowItems)}
                {sub("columnMenu", "column-after", columnItems)}
                <MenuSeparator />
                {headerItem}
                {item(
                    "delete-table",
                    "trash",
                    t("editor.table.delete"),
                    (tr, at) => removeSpan(tr, at, { axis: "row", from: 0, to: at.map.height - 1 }),
                    { destructive: true },
                )}
            </>
        );
    return (
        <>
            {row?.from === 0 && (
                <>
                    {headerItem}
                    <MenuSeparator />
                </>
            )}
            {rowItems}
            {columnItems}
        </>
    );
}
