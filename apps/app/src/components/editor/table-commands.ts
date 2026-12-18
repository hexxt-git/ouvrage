import type { Node } from "@tiptap/pm/model";
import { Plugin, Selection, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { addColumn, addRow, CellSelection, removeColumn, removeRow, TableMap } from "@tiptap/pm/tables";
import { Extension, type Editor } from "@tiptap/react";
import { COLUMN_MIN } from "@/components/common/rich-text/content";

export type Align = "left" | "center" | "right";
export type Axis = "row" | "column";
/** Some rows or columns next to each other, the last one included. */
export type Span = { axis: Axis; from: number; to: number };
export type TableAt = { position: number; table: Node; map: TableMap };

/** A column added where the others have a width of their own. */
const NEW_COLUMN = 140;
const COLUMN_STEP = 40;

export function tableAt(doc: Node, position: number): TableAt | null {
    const table = doc.nodeAt(position);
    return table?.type.name === "table" ? { position, table, map: TableMap.get(table) } : null;
}

/** The table a place in the text is in, and its cell there. */
export function cellAt(doc: Node, place: number) {
    const $place = doc.resolve(place);
    for (let depth = $place.depth; depth > 0; depth--) {
        if ($place.node(depth).type.name !== "table" || depth + 2 > $place.depth) continue;
        return {
            ...tableAt(doc, $place.before(depth))!,
            row: $place.index(depth),
            column: $place.index(depth + 1),
        };
    }
    return null;
}

/** The rows or columns the selection covers in its table. */
export function selectedSpan(state: EditorState, axis: Axis): (TableAt & { span: Span }) | null {
    const { selection, doc } = state;
    const inner = selection instanceof CellSelection ? selection.$anchorCell.pos + 1 : selection.from;
    const found = cellAt(doc, inner);
    if (!found) return null;
    let [from, to] = axis === "row" ? [found.row, found.row] : [found.column, found.column];
    if (selection instanceof CellSelection) {
        const start = found.position + 1;
        const { top, bottom, left, right } = found.map.rectBetween(
            selection.$anchorCell.pos - start,
            selection.$headCell.pos - start,
        );
        [from, to] = axis === "row" ? [top, bottom - 1] : [left, right - 1];
    }
    return { ...found, span: { axis, from, to } };
}

const cellPosition = ({ position, table, map }: TableAt, row: number, column: number) =>
    position + 1 + map.positionAt(row, column, table);

export function selectSpan(tr: Transaction, at: TableAt, { axis, from, to }: Span) {
    const { map } = at;
    const [first, last] =
        axis === "row"
            ? [cellPosition(at, from, 0), cellPosition(at, to, map.width - 1)]
            : [cellPosition(at, 0, from), cellPosition(at, map.height - 1, to)];
    return tr.setSelection(CellSelection.create(tr.doc, first, last));
}

const rectOf = ({ position, table, map }: TableAt) => ({
    map,
    table,
    tableStart: position + 1,
    left: 0,
    top: 0,
    right: map.width,
    bottom: map.height,
});

export const hasHeader = ({ table }: TableAt) => table.firstChild!.firstChild!.type.name === "tableHeader";
const widthsOf = ({ table }: TableAt): (number | null)[] =>
    Array.from(
        { length: table.firstChild!.childCount },
        (_, column) => (table.firstChild!.child(column).attrs.colwidth as number[] | null)?.[0] ?? null,
    );
export const alignOf = ({ table }: TableAt, column: number) =>
    (table.firstChild!.maybeChild(column)?.attrs.align ?? null) as Align | null;

function caretIn(tr: Transaction, position: number, row: number, column: number) {
    const at = tableAt(tr.doc, position);
    if (!at) return tr;
    const cell = cellPosition(at, Math.min(row, at.map.height - 1), Math.min(column, at.map.width - 1));
    return tr.setSelection(Selection.near(tr.doc.resolve(cell + 1)));
}

/** Adds a row or a column in front of the one `index` counts, and puts the caret in it. */
export function insertAt(tr: Transaction, at: TableAt, axis: Axis, index: number) {
    if (axis === "row") {
        const row = Math.max(index, hasHeader(at) ? 1 : 0);
        addRow(tr, rectOf(at), row);
        return caretIn(tr, at.position, row, 0);
    }
    const widths = widthsOf(at);
    addColumn(tr, rectOf(at), index);
    if (widths.every((width) => width !== null))
        setWidths(tr, at.position, widths.toSpliced(index, 0, NEW_COLUMN));
    return caretIn(tr, at.position, 0, index);
}

/** The table goes with its last row or column. */
export function removeSpan(tr: Transaction, at: TableAt, { axis, from, to }: Span) {
    const { map, position, table } = at;
    const size = axis === "row" ? map.height : map.width;
    if (to - from + 1 >= size) {
        tr.deleteRange(position, position + table.nodeSize);
        return tr.setSelection(Selection.near(tr.doc.resolve(Math.min(position, tr.doc.content.size)), 1));
    }
    for (let index = to; index >= from; index--) {
        const rect = rectOf(tableAt(tr.doc, position)!);
        if (axis === "row") removeRow(tr, rect, index);
        else removeColumn(tr, rect, index);
    }
    return axis === "row" ? caretIn(tr, position, from, 0) : caretIn(tr, position, 0, from);
}

/** Moves rows or columns in front of the one `target` counts, as they stood before the move. A header stays on top. */
export function moveSpan(tr: Transaction, at: TableAt, span: Span, target: number) {
    const { axis, from, to } = span;
    if (target >= from && target <= to + 1) return false;
    if (axis === "row" && hasHeader(at) && (from === 0 || target === 0)) return false;
    const count = to - from + 1;
    const start = target > to ? target - count : target;
    const { position, table } = at;
    const shift = (parent: Node, inside: number) => {
        const offset = (index: number) => {
            let sum = inside;
            for (let i = 0; i < index; i++) sum += parent.child(i).nodeSize;
            return sum;
        };
        const moved = Array.from({ length: count }, (_, index) => parent.child(from + index));
        const size = moved.reduce((sum, node) => sum + node.nodeSize, 0);
        const left = offset(from);
        const goal = offset(target);
        tr.delete(left, left + size).insert(target > to ? goal - size : goal, moved);
    };
    if (axis === "row") shift(table, position + 1);
    else {
        let inside = position + 1;
        table.forEach((row) => {
            // Each row keeps its size, so the next one stays where it is.
            shift(row, inside + 1);
            inside += row.nodeSize;
        });
    }
    selectSpan(tr, tableAt(tr.doc, position)!, { axis, from: start, to: start + count - 1 });
    return true;
}

export function duplicateSpan(tr: Transaction, at: TableAt, { axis, from, to }: Span) {
    const { position, table } = at;
    const copy = (parent: Node, inside: number) => {
        let end = inside;
        const nodes: Node[] = [];
        for (let index = 0; index <= to; index++) {
            if (index >= from) nodes.push(parent.child(index));
            end += parent.child(index).nodeSize;
        }
        tr.insert(end, nodes);
    };
    if (axis === "row") copy(table, position + 1);
    else {
        let after = position + 1 + table.content.size;
        for (let index = table.childCount - 1; index >= 0; index--) {
            after -= table.child(index).nodeSize;
            copy(table.child(index), after + 1);
        }
    }
    selectSpan(tr, tableAt(tr.doc, position)!, { axis, from: to + 1, to: to + 1 + to - from });
}

/** Every cell of some rows or columns, the last one first. */
function cellsOf({ position, table }: TableAt, { axis, from, to }: Span) {
    const cells: { node: Node; from: number; row: number; column: number }[] = [];
    table.forEach((line, offset, row) =>
        line.forEach((node, inside, column) => {
            const index = axis === "row" ? row : column;
            if (index >= from && index <= to)
                cells.push({ node, from: position + 2 + offset + inside, row, column });
        }),
    );
    return cells.reverse();
}

export function clearSpan(tr: Transaction, at: TableAt, span: Span) {
    for (const { node, from } of cellsOf(at, span))
        if (node.content.size > 2 || node.textContent)
            tr.replaceWith(from + 1, from + node.nodeSize - 1, node.type.schema.nodes.paragraph!.create());
}

export function alignSpan(tr: Transaction, at: TableAt, { from, to }: Span, align: Align | null) {
    for (const cell of cellsOf(at, { axis: "column", from, to }))
        tr.setNodeMarkup(cell.from, null, { ...cell.node.attrs, align });
}

/** `widths` has one for each column; null shares what the others leave. */
export function setWidths(tr: Transaction, position: number, widths: (number | null)[]) {
    const at = tableAt(tr.doc, position)!;
    for (const { node, from, column } of cellsOf(at, { axis: "row", from: 0, to: at.map.height - 1 })) {
        const width = widths[column] ?? null;
        const now = (node.attrs.colwidth as number[] | null)?.[0] ?? null;
        if (width !== now)
            tr.setNodeMarkup(from, null, {
                ...node.attrs,
                colwidth: width && [Math.max(COLUMN_MIN, Math.round(width))],
            });
    }
}

/** The first row becomes the header, or a row like the others. */
export function setHeader(tr: Transaction, at: TableAt, header: boolean) {
    const type = at.table.type.schema.nodes[header ? "tableHeader" : "tableCell"]!;
    for (const { node, from } of cellsOf(at, { axis: "row", from: 0, to: 0 }))
        tr.setNodeMarkup(from, type, node.attrs);
}

/** The widths the columns have on the screen. */
export function measureWidths(editor: Editor, { position }: TableAt): number[] {
    const element = editor.view.nodeDOM(position);
    const row = element instanceof HTMLElement ? element.querySelector("tr") : null;
    const widths = [...(row?.cells ?? [])].map((cell) => cell.getBoundingClientRect().width);
    // Whole numbers that add up to no more than the table is wide, or it would scroll by a pixel.
    let left = Math.floor(widths.reduce((sum, width) => sum + (width % 1), 0) + 0.01);
    return widths.map((width) => Math.floor(width) + (left-- > 0 ? 1 : 0));
}

/** Makes columns wider or narrower by a step. The others keep the widths they have. */
export function stepWidth(editor: Editor, at: TableAt, { from, to }: Span, step: 1 | -1) {
    const { tr } = editor.state;
    const widths = measureWidths(editor, at).map((width, column) =>
        column >= from && column <= to ? width + step * COLUMN_STEP : width,
    );
    setWidths(tr, at.position, widths);
    editor.view.dispatch(tr);
}

/** What most cells of a column have; one that says something wins over as many that say nothing. */
function most<T>(values: T[], nothing: T): T {
    const counts = new Map<T, number>();
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
    let [chosen, best] = [nothing, counts.get(nothing) ?? 0];
    for (const [value, count] of counts)
        if (value !== nothing && count >= best && count > (chosen === nothing ? 0 : best))
            [chosen, best] = [value, count];
    return chosen;
}

/** Puts a table in the one shape Markdown has: no merged cells, one header at most, columns that are all of a kind. */
function straighten(tr: Transaction, position: number, table: Node) {
    const { tableHeader, tableCell } = table.type.schema.nodes;
    const map = TableMap.get(table);
    const header = table.firstChild!.firstChild!.type === tableHeader;
    const merged =
        map.problems?.some(({ type }) => type !== "colwidth mismatch") ||
        table.children.some((row) => row.childCount !== map.width);
    if (merged) {
        const rows = Array.from({ length: map.height }, (_, row) =>
            Array.from({ length: map.width }, (_, column) => {
                const index = row * map.width + column;
                const cell =
                    map.map.indexOf(map.map[index]!) === index ? table.nodeAt(map.map[index]!) : null;
                const type = header && row === 0 ? tableHeader! : tableCell!;
                return cell
                    ? type.create({ ...cell.attrs, colspan: 1, rowspan: 1, colwidth: null }, cell.content)
                    : type.createAndFill()!;
            }),
        );
        const { tableRow } = table.type.schema.nodes;
        tr.replaceWith(
            position + 1,
            position + 1 + table.content.size,
            rows.map((cells) => tableRow!.create(null, cells)),
        );
        return;
    }
    const aligns = Array.from({ length: map.width }, (_, column) =>
        most(
            table.children.map((row) => row.child(column).attrs.align as Align | null),
            null,
        ),
    );
    const widths = Array.from({ length: map.width }, (_, column) =>
        most(
            table.children.map((row) => (row.child(column).attrs.colwidth as number[] | null)?.[0] ?? null),
            null,
        ),
    );
    for (const { node, from, row, column } of cellsOf(
        { position, table, map },
        { axis: "row", from: 0, to: map.height - 1 },
    )) {
        const type = header && row === 0 ? tableHeader! : tableCell!;
        const [align, width] = [aligns[column]!, widths[column]!];
        const now = (node.attrs.colwidth as number[] | null)?.[0] ?? null;
        if (node.type !== type || node.attrs.align !== align || now !== width)
            tr.setNodeMarkup(from, type, { ...node.attrs, align, colwidth: width && [width] });
    }
}

/** Keeps every table in the shape it can be written in, whatever was pasted, moved or added. */
export const TableShape = Extension.create({
    name: "tableShape",
    addProseMirrorPlugins() {
        const straight = new WeakSet<Node>();
        return [
            new Plugin({
                appendTransaction(transactions, _before, { doc, tr }) {
                    if (!transactions.some(({ docChanged }) => docChanged)) return;
                    doc.forEach((block, offset) => {
                        if (straight.has(block)) return;
                        straight.add(block);
                        const look = (node: Node, position: number) => {
                            if (node.type.name === "table") straighten(tr, tr.mapping.map(position), node);
                            return !node.isTextblock && node.type.name !== "table";
                        };
                        if (look(block, offset))
                            block.descendants((node, inside) => look(node, offset + 1 + inside));
                    });
                    return tr.docChanged ? tr : null;
                },
            }),
        ];
    },
});

/** Runs a change of the table the caret is in; false when it is in none. */
function inTable(
    editor: Editor,
    axis: Axis,
    change: (tr: Transaction, at: TableAt, span: Span) => boolean | void | Transaction,
) {
    const found = selectedSpan(editor.state, axis);
    if (!found) return false;
    const { tr } = editor.state;
    if (change(tr, found, found.span) === false) return true;
    editor.view.dispatch(tr.scrollIntoView());
    return true;
}

/** Moves the rows the caret or the selection is in by one; the header stays on top. */
export const moveRows = (editor: Editor, step: 1 | -1) =>
    inTable(editor, "row", (tr, at, span) => {
        const first = hasHeader(at) ? 1 : 0;
        const goal = step < 0 ? span.from - 1 : span.to + 2;
        if (span.from < first || goal < first || goal > at.map.height) return false;
        const caret = editor.state.selection;
        const row = at.table.resolve(at.map.positionAt(span.from, 0, at.table)).before();
        const offset = caret.from - (at.position + 1 + row);
        moveSpan(tr, at, span, goal);
        if (!(caret instanceof CellSelection)) {
            const moved = tableAt(tr.doc, at.position)!;
            const start = moved.table.resolve(
                moved.map.positionAt(step < 0 ? span.from - 1 : span.from + 1, 0, moved.table),
            );
            tr.setSelection(TextSelection.near(tr.doc.resolve(at.position + 1 + start.before() + offset)));
        }
    });

export const TableKeys = Extension.create({
    name: "tableKeys",
    priority: 900,
    addKeyboardShortcuts() {
        const { editor } = this;
        const inCell = () => cellAt(editor.state.doc, editor.state.selection.from);
        return {
            "Mod-Enter": () => inTable(editor, "row", (tr, at, span) => insertAt(tr, at, "row", span.to + 1)),
            "Shift-Enter": () => Boolean(inCell()) && editor.commands.splitBlock(),
            Tab: () => {
                if (!inCell()) return false;
                if (editor.commands.goToNextCell()) return true;
                return inTable(editor, "row", (tr, at) => insertAt(tr, at, "row", at.map.height));
            },
            "Shift-Tab": () => Boolean(inCell()) && (editor.commands.goToPreviousCell(), true),
            // First the cell's text, then the table, then the whole document.
            "Mod-a": () => {
                const { selection, tr, doc } = editor.state;
                const cell = inCell();
                if (
                    !cell ||
                    (selection instanceof CellSelection &&
                        selection.isColSelection() &&
                        selection.isRowSelection())
                )
                    return false;
                const from = cellPosition(cell, cell.row, cell.column);
                const text = [from + 1, from + doc.nodeAt(from)!.nodeSize - 1] as const;
                const inside = TextSelection.between(doc.resolve(text[0]), doc.resolve(text[1]), -1);
                const all = selection.from <= inside.from && selection.to >= inside.to;
                if (all || inside.empty)
                    selectSpan(tr, cell, { axis: "row", from: 0, to: cell.map.height - 1 });
                else tr.setSelection(inside);
                editor.view.dispatch(tr);
                return true;
            },
            // The cell itself, from which Shift and the arrows take more of them.
            Escape: () => {
                const { selection, tr } = editor.state;
                const cell = inCell();
                if (!cell) return false;
                if (selection instanceof CellSelection)
                    tr.setSelection(
                        Selection.near(selection.$headCell.doc.resolve(selection.$headCell.pos + 1)),
                    );
                else tr.setSelection(CellSelection.create(tr.doc, cellPosition(cell, cell.row, cell.column)));
                editor.view.dispatch(tr);
                return true;
            },
            Backspace: () => deleteSelected(editor),
            Delete: () => deleteSelected(editor),
        };
    },
});

/** Whole rows or columns go; other cells are only emptied, which the tables' own plugin does. */
function deleteSelected(editor: Editor) {
    const { selection } = editor.state;
    if (!(selection instanceof CellSelection) || selection.$anchorCell.pos === selection.$headCell.pos)
        return false;
    const [rows, columns] = [selection.isRowSelection(), selection.isColSelection()];
    if (!rows && !columns) return false;
    return inTable(editor, rows ? "row" : "column", removeSpan);
}
