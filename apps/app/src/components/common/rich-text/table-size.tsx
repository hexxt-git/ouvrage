import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { TextSelection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { Button } from "@ui-sdk/react/button";
import { cn } from "@ouvrage/ui/cn";
import { Popover, PopoverContent } from "@ouvrage/ui/popover";

const ROWS = 8;
const COLUMNS = 8;
const SQUARE = 24;

const within = (value: number, most: number) => Math.min(Math.max(value, 1), most);

/** Puts an empty table in place of an empty line, or under the line the caret is in. */
function insertTable(editor: Editor, rows: number, columns: number) {
    const { tr, selection, schema } = editor.state;
    const { table, tableRow, tableHeader, tableCell, paragraph } = schema.nodes;
    const row = (type: typeof tableCell) =>
        tableRow!.create(
            null,
            Array.from({ length: columns }, () => type!.create(null, paragraph!.create())),
        );
    const made = table!.create(null, [
        row(tableHeader),
        ...Array.from({ length: rows - 1 }, () => row(tableCell)),
    ]);
    const { $from } = selection;
    const empty = $from.depth === 1 && $from.parent.type === paragraph && !$from.parent.content.size;
    const after = $from.depth ? $from.after(1) : $from.pos;
    const at = empty ? $from.before(1) : after;
    tr.replaceWith(at, after, made);
    tr.setSelection(TextSelection.near(tr.doc.resolve(at + 3)));
    editor.view.dispatch(tr.scrollIntoView());
    editor.view.focus();
}

/** How many rows and columns a new table has: pointed at, or chosen with the arrows. */
export function TableSize({ editor, open, onClose }: { editor: Editor; open: boolean; onClose: () => void }) {
    const { t } = useTranslation();
    const [{ rows, columns }, setSize] = useState({ rows: 3, columns: 3 });
    const grow = (down: number, across: number) =>
        setSize({ rows: within(rows + down, 20), columns: within(columns + across, 12) });
    const shown = { rows: Math.max(ROWS, rows), columns: Math.max(COLUMNS, columns) };

    function onKeyDown(event: KeyboardEvent) {
        const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[
            event.key
        ];
        if (!step) return;
        event.preventDefault();
        grow(step[0]!, step[1]!);
    }
    function onPointerMove({ currentTarget, clientX, clientY }: PointerEvent) {
        const { left, top } = currentTarget.getBoundingClientRect();
        setSize({
            rows: within(Math.ceil((clientY - top) / SQUARE), shown.rows),
            columns: within(Math.ceil((clientX - left) / SQUARE), shown.columns),
        });
    }

    return (
        <Popover
            open={open}
            onOpenChange={(next) => {
                if (next) return;
                setSize({ rows: 3, columns: 3 });
                onClose();
            }}
        >
            <PopoverContent
                aria-label={t("editor.table.size")}
                anchor={{
                    getBoundingClientRect: () => {
                        const { left, top, bottom } = editor.view.coordsAtPos(editor.state.selection.from);
                        return new DOMRect(left, top, 1, bottom - top);
                    },
                }}
                side="bottom"
                align="start"
                sideOffset={6}
                finalFocus={() => editor.view.dom}
            >
                <Button
                    aria-label={t("editor.table.insertSize", { rows, columns })}
                    onKeyDown={onKeyDown}
                    onPointerMove={onPointerMove}
                    onClick={() => {
                        insertTable(editor, rows, columns);
                        setSize({ rows: 3, columns: 3 });
                        onClose();
                    }}
                    className="grid cursor-pointer rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-surface"
                    style={{ gridTemplateColumns: `repeat(${shown.columns}, ${SQUARE}px)` }}
                >
                    {Array.from({ length: shown.rows * shown.columns }, (_, at) => {
                        const [row, column] = [Math.floor(at / shown.columns), at % shown.columns];
                        const chosen = row < rows && column < columns;
                        return (
                            <span key={at} className="p-0.5" style={{ height: SQUARE }}>
                                <span
                                    className={cn(
                                        "block size-full rounded-[3px] border",
                                        chosen ? "border-ink-soft bg-brand" : "border-table-line bg-raised",
                                    )}
                                />
                            </span>
                        );
                    })}
                </Button>
                <p
                    role="status"
                    className="mt-2.5 text-center text-sm font-medium text-ink-soft tabular-nums"
                >
                    {t("editor.table.sizeNow", { rows, columns })}
                </p>
            </PopoverContent>
        </Popover>
    );
}
