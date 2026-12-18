import { type Block, type Cell, type Inline, type Level, type ListItem, plainText } from "../content.js";
import type { Prepared } from "../input.js";
import { COLORS, type Look } from "../look.js";
import { fitPicture } from "../picture.js";
import { isRightToLeft } from "../text.js";
import { CELL_X, fitColumns, INDENT } from "./columns.js";
import type { Row } from "./flow.js";
import { drawLine, type Line, type TextStyle, type Typesetter } from "./type.js";

type Doc = PDFKit.PDFDocument;
type Table = Extract<Block, { type: "table" }>;

/** Where a block goes: its left edge and width, the colour of its text, and what is drawn beside it. */
type Place = {
    x: number;
    width: number;
    color: string;
    tight?: boolean;
    /** Of the text in a table, instead of the body's. */
    cell?: TextStyle;
};

const CELL_Y = 4.5;
/** An image is no taller than this, on a page and in a cell. */
const TALLEST = 560;
const TALLEST_IN_CELL = 220;
const CAPTION = 5;
/** The side of a checklist's box, as a multiple of the text's size. */
const BOX = 0.82;
/** A table's row taller than this may be cut by a page break. */
const ROW_MAX = 260;

const space = { paragraph: 7, item: 3.5, block: 10 };

const headingStyle = (look: Look, level: Level): TextStyle => {
    const { size } = look.typeface;
    return {
        1: { size: size + 5, leading: 1.3, color: look.accent, bold: true },
        2: { size: size + 2, leading: 1.35, color: COLORS.ink, bold: true },
        3: { size: size + 0.5, leading: 1.4, color: COLORS.soft, bold: true },
        4: { size, leading: 1.4, color: COLORS.muted, bold: true },
    }[level];
};
const HEADING_GAP: Record<Level, number> = { 1: 24, 2: 16, 3: 12, 4: 10 };

export class BlockLayout {
    readonly body: TextStyle;

    constructor(
        private type: Typesetter,
        private look: Look,
        /** The number each heading gets, in the order of the text. */
        private labels: string[],
        private pictures: Prepared["pictures"],
        private wording: Prepared["wording"],
        /** The width of the page's text. */
        private full: number,
    ) {
        this.body = { size: look.typeface.size, leading: 1.5, color: COLORS.ink };
    }

    blocks(all: Block[], place: Place): Row[] {
        const rows: Row[] = [];
        let after: Block["type"] | null = null;
        for (const block of all) {
            const made = this.block(block, place);
            if (made[0] && after === "heading" && block.type !== "heading") made[0].gap = 5;
            if (made[0] && (after === "table" || after === "code" || after === "image") && !place.cell)
                made[0].gap = Math.max(made[0].gap, space.block);
            rows.push(...made);
            after = block.type;
        }
        return rows;
    }

    heading(text: Inline, level: Level, place: Place, index?: number): Row[] {
        const rows = this.text(text, headingStyle(this.look, level), place, HEADING_GAP[level]);
        for (const row of rows) row.keep = true;
        if (rows[0] && index !== undefined) rows[0].heading = index;
        return rows;
    }

    private headings = 0;

    private block(block: Block, place: Place): Row[] {
        switch (block.type) {
            case "heading": {
                const index = this.headings++;
                const label = this.labels[index];
                const text = label ? [{ text: `${label} ` }, ...block.text] : block.text;
                return this.heading(text, block.level, place, index);
            }
            case "paragraph":
                return this.text(
                    block.text,
                    this.styleIn(place),
                    place,
                    place.cell ? 0 : place.tight ? space.item : space.paragraph,
                );
            case "image":
                return this.image(block, place);
            case "list":
                return this.list(block, place);
            case "quote":
                return this.quote(block, place);
            case "code":
                return this.code(block.text, place);
            case "table":
                return this.table(block, place);
            case "rule":
                return [
                    {
                        height: 1,
                        gap: 14,
                        draw: (doc, top) => hairline(doc, place.x, top, place.width, COLORS.strong),
                    },
                ];
        }
    }

    private styleIn(place: Place): TextStyle {
        return place.cell ?? { ...this.body, color: place.color };
    }

    private image({ image, caption }: Extract<Block, { type: "image" }>, place: Place): Row[] {
        const picture = this.pictures.get(image.address);
        const gap = place.cell ? 0 : space.block;
        if (!picture) {
            const text = caption ? `${this.wording.noImage} · ${caption}` : this.wording.noImage;
            const rows = this.text(
                [{ text }],
                { ...this.styleIn(place), color: COLORS.muted, bold: false },
                place,
                gap,
            );
            return rows;
        }
        const { width, height } = fitPicture(picture, image.width, {
            full: this.full,
            room: place.width,
            tallest: place.cell ? TALLEST_IN_CELL : TALLEST,
        });
        const { align } = place.cell ?? {};
        const left =
            align === "right" ? place.width - width : align === "center" ? (place.width - width) / 2 : 0;
        const drawn: Row = {
            height: height + (place.cell ? 2 : 0),
            gap,
            keep: Boolean(caption) && !place.cell,
            draw: (doc, top) => {
                try {
                    doc.image(Buffer.from(picture.bytes), place.x + left, top, { width, height });
                } catch {
                    // A damaged file: the frame says where it was.
                    doc.rect(place.x + left, top, width, height).fill(COLORS.band);
                }
            },
        };
        if (!caption || place.cell) return [drawn];
        const style: TextStyle = {
            ...this.body,
            size: this.body.size - 1,
            leading: 1.4,
            color: COLORS.muted,
        };
        return [drawn, ...this.text([{ text: caption }], style, place, CAPTION)];
    }

    /** One row per line, with no first or last line of a paragraph left alone. */
    text(text: Inline, style: TextStyle, { x, width }: Place, gap: number): Row[] {
        const lines = this.type.lines(text, width, style);
        return lines.map((line, index) => ({
            height: line.height,
            gap: index ? 0 : gap,
            keep: lines.length > 1 && (index === 0 || index === lines.length - 2),
            draw: (doc, top) => drawLine(doc, line, x, top),
        }));
    }

    private list(list: Extract<Block, { type: "list" }>, place: Place): Row[] {
        const style = this.styleIn(place);
        const numbers = list.items.map((_, index) => this.mark(`${list.start + index}.`, style));
        const indent = Math.max(INDENT, ...(list.ordered ? numbers.map((line) => line.width + 7) : []));
        const [lead] = list.items[0]?.blocks ?? [];
        const rightToLeft = lead?.type === "paragraph" && isRightToLeft(plainText(lead.text));
        const inside = {
            ...place,
            x: rightToLeft ? place.x : place.x + indent,
            width: Math.max(place.width - indent, 60),
            tight: true,
        };
        return list.items.flatMap((item, index) => {
            const rows = this.blocks(item.blocks, inside);
            const first = rows[0] ?? { height: style.size * style.leading, gap: 0, draw: () => {} };
            first.gap = place.cell ? 0 : index || place.tight ? space.item : space.paragraph;
            const { draw } = first;
            first.draw = (doc, top, gap) => {
                draw(doc, top, gap);
                const number = numbers[index]!;
                const right = place.x + place.width;
                if (item.checked !== null)
                    this.box(
                        doc,
                        rightToLeft ? right - 1 - style.size * BOX : place.x + 1,
                        top,
                        item.checked,
                        style,
                    );
                else if (!list.ordered) this.bullet(doc, rightToLeft ? right - 6 : place.x + 6, top, style);
                else
                    drawLine(
                        doc,
                        number,
                        rightToLeft ? right - indent + 7 : place.x + indent - 7 - number.width,
                        top,
                    );
            };
            return rows.length ? rows : [first];
        });
    }

    private mark(text: string, { size, leading }: TextStyle): Line {
        return this.type.lines([{ text }], Infinity, { size, leading, color: COLORS.soft })[0]!;
    }

    private bullet(doc: Doc, x: number, top: number, { size, leading }: TextStyle) {
        doc.circle(x, top + (size * leading) / 2 + size * 0.07, size * 0.15).fill(COLORS.soft);
    }

    private box(
        doc: Doc,
        x: number,
        top: number,
        checked: NonNullable<ListItem["checked"]>,
        { size, leading }: TextStyle,
    ) {
        const side = size * BOX;
        const y = top + (size * leading - side) / 2;
        doc.lineWidth(0.8).roundedRect(x, y, side, side, 1);
        if (!checked) return void doc.strokeColor(COLORS.soft).stroke();
        doc.fillAndStroke(this.look.accent, this.look.accent);
        doc.moveTo(x + side * 0.22, y + side * 0.52)
            .lineTo(x + side * 0.42, y + side * 0.73)
            .lineTo(x + side * 0.78, y + side * 0.28)
            .lineWidth(1.1)
            .strokeColor("#ffffff")
            .stroke();
    }

    private quote({ callout, blocks }: Extract<Block, { type: "quote" }>, place: Place): Row[] {
        const inside = {
            ...place,
            ...(!callout && { x: place.x + 14, width: place.width - 14, color: COLORS.soft }),
        };
        const label = callout
            ? this.text(
                  [{ text: this.wording.callouts[callout] }],
                  { ...this.body, color: COLORS.ink, bold: true },
                  inside,
                  space.block,
              )
            : [];
        for (const row of label) row.keep = blocks.length > 0;
        const rows = [...label, ...this.blocks(blocks, inside)];
        if (label.length && rows[label.length]) rows[label.length]!.gap = 2;
        if (callout) {
            const pad = 8;
            const line = (doc: Doc, y: number) => doc.rect(place.x, y, place.width, 0.6).fill(COLORS.strong);
            const first = rows[0]!;
            const opening = first.draw;
            first.gap = space.block;
            first.height += pad;
            first.draw = (doc, top, gap) => {
                line(doc, top);
                opening(doc, top + pad, gap);
            };
            const last = rows.at(-1)!;
            const closing = last.draw;
            last.height += pad;
            last.draw = (doc, top, gap) => {
                line(doc, top + last.height);
                closing(doc, top, gap);
            };
            return rows;
        }
        rows.forEach((row, index) => {
            const { draw } = row;
            if (!index) row.gap = space.block;
            row.draw = (doc, top, gap) => {
                const above = index ? gap : 0;
                doc.rect(place.x, top - above, 2, row.height + above).fill(COLORS.strong);
                draw(doc, top, gap);
            };
        });
        return rows;
    }

    private code(text: string, place: Place): Row[] {
        const style: TextStyle = { size: this.body.size * 0.85, leading: 1.5, color: COLORS.ink, code: true };
        const lines = text
            .split("\n")
            .flatMap((line) => this.type.lines([{ text: line, code: true }], place.width - 20, style));
        const pad = 7;
        return lines.map((line, index) => {
            const above = index === 0 ? pad : 0;
            const below = index === lines.length - 1 ? pad : 0;
            const height = line.height + above + below;
            return {
                height,
                gap: index ? 0 : space.block,
                keep: lines.length > 1 && (index === 0 || index === lines.length - 2),
                draw: (doc, top) => {
                    // A hair taller, so that no white line shows between two bands.
                    doc.rect(place.x, top, place.width, height + (below ? 0 : 0.4)).fill(COLORS.band);
                    drawLine(doc, line, place.x + 10, top + above);
                },
            };
        });
    }

    private table(table: Table, place: Place): Row[] {
        const { header, rows, align } = table;
        const columns = align.length;
        const fit = fitColumns(this.type, table, {
            width: place.width,
            full: this.full,
            body: this.body,
            imageWidth: ({ image }) => {
                const picture = this.pictures.get(image.address);
                const size = { full: this.full, room: place.width, tallest: TALLEST_IN_CELL };
                return picture ? fitPicture(picture, image.width, size).width : 0;
            },
        });
        const style: TextStyle = { ...this.body, size: fit.size, leading: 1.4 };
        const lefts = fit.widths.map(
            (_, index) => place.x + fit.widths.slice(0, index).reduce((a, b) => a + b, 0),
        );
        const right = lefts.at(-1)! + fit.widths.at(-1)!;
        const width = right - place.x;

        const tableRow = (cells: Cell[], head: boolean, first: boolean, last: boolean): Row[] => {
            const set = cells.map((cell, column) =>
                this.blocks(cell, {
                    x: lefts[column]! + CELL_X,
                    width: fit.widths[column]! - CELL_X * 2,
                    color: style.color,
                    cell: {
                        ...style,
                        bold: head,
                        // Left unset, an Arabic cell starts on the right.
                        align: align[column] === "left" ? undefined : align[column],
                    },
                }),
            );
            const lineHeight = style.size * style.leading;
            const heightOf = (lines: Row[]) => lines.reduce((sum, line) => sum + line.height, 0);
            const count = Math.max(1, ...set.map((lines) => lines.length));
            const whole = Math.max(lineHeight, ...set.map(heightOf)) + CELL_Y * 2 <= ROW_MAX;
            const slices = whole
                ? [[0, count]]
                : Array.from({ length: count }, (_, line) => [line, line + 1]);
            return slices.map(([from, to]): Row => {
                const above = from === 0 ? CELL_Y : 0;
                const below = to === count ? CELL_Y : 0;
                const parts = set.map((lines) => lines.slice(from, to));
                const height = Math.max(lineHeight, ...parts.map(heightOf)) + above + below;
                return {
                    height,
                    gap: 0,
                    lead: from === 0 ? 0 : CELL_Y,
                    keep: !whole && (from === 0 || to === count - 1),
                    draw: (doc, top, gap) => {
                        const lead = head ? 0 : gap;
                        if (head) doc.rect(place.x, top, width, height).fill(COLORS.band);
                        for (const lines of parts) {
                            let y = top + above;
                            for (const line of lines) {
                                line.draw(doc, y, 0);
                                y += line.height;
                            }
                        }
                        for (let column = 0; column <= columns; column++)
                            vertical(
                                doc,
                                column === columns ? right : lefts[column]!,
                                top - lead,
                                height + lead,
                            );
                        if (first && from === 0) hairline(doc, place.x, top, width, COLORS.strong);
                        if (to === count)
                            hairline(
                                doc,
                                place.x,
                                top + height,
                                width,
                                head || last ? COLORS.strong : COLORS.line,
                            );
                    },
                };
            });
        };

        const head = header ? tableRow(header, true, true, false) : [];
        const body = rows.map((cells, index) =>
            tableRow(cells, false, !header && !index, index === rows.length - 1),
        );
        for (const row of head) row.keep = rows.length > 0;
        // Two rows at least on either side of a page break.
        if (body.length > 2) for (const at of [0, body.length - 2]) body[at]!.at(-1)!.keep = true;
        const repeat =
            head.length && head.reduce((total, row) => total + row.height, 0) <= ROW_MAX ? head : undefined;
        const all = [...head, ...body.flat().map((row) => ({ ...row, repeat }))];
        if (all[0]) all[0].gap = space.block;
        return all;
    }
}

export function hairline(doc: Doc, x: number, y: number, width: number, color: string) {
    doc.moveTo(x, y)
        .lineTo(x + width, y)
        .lineWidth(0.6)
        .strokeColor(color)
        .stroke();
}

function vertical(doc: Doc, x: number, top: number, height: number) {
    doc.moveTo(x, top)
        .lineTo(x, top + height)
        .lineWidth(0.6)
        .strokeColor(COLORS.line)
        .stroke();
}
