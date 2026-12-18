import { TEXT_WIDTH } from "@ouvrage/shared";
import type { Block, Cell } from "../content.js";
import type { TextStyle, Typesetter } from "./type.js";

export const CELL_X = 6;
export const INDENT = 18;
const SMALLEST = 7;
/** A column without a width of its own, where the others leave next to nothing. */
const NARROWEST = 64;

type Table = Extract<Block, { type: "table" }>;
/** How wide an image is drawn where there is room for it. */
export type ImageWidth = (image: Extract<Block, { type: "image" }>) => number;

const total = (widths: number[]) => widths.reduce((sum, width) => sum + width, 0);

/** Each column between its least and its most, and all of them `width` wide: the longer the text, the larger the share. */
function share(least: number[], most: number[], width: number): number[] {
    const at = (unit: number) =>
        most.map((own, column) => Math.min(own, Math.max(least[column]!, unit * Math.sqrt(own))));
    let low = 0;
    let high = width;
    for (let step = 0; step < 40; step++) {
        const middle = (low + high) / 2;
        if (total(at(middle)) > width) high = middle;
        else low = middle;
    }
    const widths = at(low);
    const used = total(widths);
    return widths.map((own) => (own / used) * width);
}

/** The width of a cell's widest word, and of its widest line. */
function extentOf(
    type: Typesetter,
    cell: Cell,
    style: TextStyle,
    imageWidth: ImageWidth,
): { word: number; line: number } {
    const sizes = cell.map((block) => {
        if (block.type === "paragraph") return type.extent(block.text, style);
        if (block.type === "image") {
            const width = imageWidth(block);
            return { word: Math.min(width, 48), line: width };
        }
        if (block.type !== "list") return { word: 0, line: 0 };
        const inside = block.items.map((item) => extentOf(type, item.blocks, style, imageWidth));
        return {
            word: INDENT + Math.max(0, ...inside.map(({ word }) => word)),
            line: INDENT + Math.max(0, ...inside.map(({ line }) => line)),
        };
    });
    return {
        word: Math.max(0, ...sizes.map(({ word }) => word)),
        line: Math.max(0, ...sizes.map(({ line }) => line)),
    };
}

/** The widths the writer gave the columns, on paper; null when they gave none. */
function askedWidths({ widths }: Table, width: number, full: number): number[] | null {
    if (!widths.some((own) => own !== null)) return null;
    const shared = widths.filter((own) => own === null).length;
    const left = Math.max(TEXT_WIDTH - total(widths.map((own) => own ?? 0)), NARROWEST * shared);
    const asked = widths.map((own) => ((own ?? left / shared) * full) / TEXT_WIDTH);
    const scale = Math.min(1, width / total(asked));
    return asked.map((own) => own * scale);
}

/**
 * The widths of a table's columns, and the size its text needs to keep its words whole. `width` is the room there is,
 * and `full` the width of the page's text.
 */
export function fitColumns(
    type: Typesetter,
    table: Table,
    {
        width,
        full,
        body,
        imageWidth,
    }: { width: number; full: number; body: TextStyle; imageWidth: ImageWidth },
) {
    const pad = CELL_X * 2 + 0.5;
    const rows = [...(table.header ? [table.header] : []), ...table.rows];
    const asked = askedWidths(table, width, full);
    for (let size = body.size - 0.5; ; size -= 0.5) {
        const least = table.align.map(() => 0);
        const most = table.align.map(() => 0);
        rows.forEach((cells, index) =>
            cells.forEach((cell, column) => {
                const bold = index === 0 && table.header !== null;
                const { word, line } = extentOf(type, cell, { ...body, size, bold }, imageWidth);
                least[column] = Math.max(least[column]!, Math.min(word, width * 0.4) + pad);
                most[column] = Math.max(most[column]!, Math.min(line, width * 4) + pad);
            }),
        );
        const last = size - 0.5 < SMALLEST;
        if (asked) {
            if (last || least.every((own, column) => own <= asked[column]! + 0.01))
                return { size, widths: asked };
            continue;
        }
        if (total(least) <= width) return { size, widths: share(least, most, width) };
        // Too many columns even in small type: the longest words are cut.
        if (last)
            return {
                size,
                widths: share(
                    least.map(() => 0),
                    least,
                    width,
                ),
            };
    }
}
