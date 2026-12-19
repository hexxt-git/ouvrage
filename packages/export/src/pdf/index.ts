import PDFDocument from "pdfkit";
import { headingsOf, type Level, plainText } from "../content.js";
import type { Prepared } from "../input.js";
import { CODE_FONT, COLORS, FALLBACK_FONT, fontFile, headingLabels, headingNumbers } from "../look.js";
import { BlockLayout, hairline } from "./blocks.js";
import { type Page, pageOfHeading, paginate, type Row } from "./flow.js";
import { drawLine, type Line, type TextStyle, Typesetter } from "./type.js";

type Doc = PDFKit.PDFDocument;

const WIDTH = 595.28;
const HEIGHT = 841.89;
const SIDE = 71;
const TOP = 88;
const BOTTOM = 78;
const TEXT_WIDTH = WIDTH - SIDE * 2;
const TEXT_HEIGHT = HEIGHT - TOP - BOTTOM;

type Entry = { text: string; level: Level; index: number };
/** The contents leave out the headings below this level. */
const DEEPEST_LISTED = 3;

export async function toPdf(document: Prepared): Promise<Uint8Array> {
    const { look, title, company, locale, wording, content } = document;
    const doc = new PDFDocument({
        size: "A4",
        margin: 0,
        autoFirstPage: false,
        lang: locale === "fr" ? "fr-FR" : "en-GB",
        displayTitle: true,
        info: {
            Title: title,
            Author: company,
            Subject: document.kind,
            Creator: "Ouvrage",
            Producer: "Ouvrage",
        },
    });
    const bytes = collect(doc);
    const { files, arabic } = look.typeface;
    for (const name of [...Object.values(files), ...Object.values(arabic), CODE_FONT, FALLBACK_FONT])
        doc.registerFont(name, fontFile(name));

    const type = new Typesetter(look.typeface);
    const headings = headingsOf(content.blocks);
    const labels = headingLabels(
        headings.map(({ level }) => level),
        headingNumbers(look, content),
    );
    const all: Entry[] = headings.map(({ text, level }, index) => ({
        text: labels[index] ? `${labels[index]} ${plainText(text)}` : plainText(text),
        level,
        index,
    }));
    const signatures = all.length;
    all.push({ text: wording.signatures, level: 1, index: signatures });

    const entries = all.filter(({ level }) => level <= DEEPEST_LISTED);

    const layout = new BlockLayout(type, look, labels, document.pictures, wording, TEXT_WIDTH);
    const place = { x: SIDE, width: TEXT_WIDTH, color: COLORS.ink };
    const body = paginate(
        [...layout.blocks(content.blocks, place), ...signatureRows(document, type, layout, signatures)],
        TEXT_HEIGHT,
    );
    /** Counted from 1, as printed; the cover is the first page. Known once the contents are laid out. */
    let firstPage = 2;
    const pageOf = (index: number) => firstPage + pageOfHeading(body, index);
    const contents = headings.length
        ? paginate(contentsRows(document, type, entries, pageOf), TEXT_HEIGHT)
        : [];
    firstPage += contents.length;
    const total = 1 + contents.length + body.length;

    doc.addPage();
    cover(doc, document, type);

    const branch: PDFKit.PDFOutline[] = [doc.outline];
    const paint = (page: Page, number: number) => {
        doc.addPage();
        running(doc, document, type, number, total);
        for (const { row, top, gap } of page) {
            const entry = row.heading === undefined ? undefined : all[row.heading];
            if (entry) {
                doc.addNamedDestination(anchor(entry.index), "XYZ", 0, TOP + top - 12, null);
                const parent = branch[entry.level - 1] ?? branch.at(-1)!;
                // Left is counted from the page's right edge. Both are missing from the types.
                const spot = { top: TOP + top - 12, left: WIDTH } as object;
                const item = parent.addItem(entry.text, spot);
                branch.length = Math.min(branch.length, entry.level);
                branch.push(item);
            }
            row.draw(doc, TOP + top, gap);
        }
    };
    contents.forEach((page, index) => paint(page, 2 + index));
    body.forEach((page, index) => paint(page, firstPage + index));
    doc.end();
    return bytes;
}

const anchor = (index: number) => `heading-${index}`;

function collect(doc: Doc): Promise<Uint8Array> {
    return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        doc.on("data", (chunk: Buffer) => chunks.push(chunk));
        doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
        doc.on("error", reject);
    });
}

function cover(
    doc: Doc,
    { look, title, kind, company, content, mention, details, wording }: Prepared,
    type: Typesetter,
) {
    const { size } = look.typeface;
    const write = (text: string, top: number, style: Partial<TextStyle>, x = SIDE, width = TEXT_WIDTH) => {
        for (const line of type.lines([{ text }], width, {
            size,
            leading: 1.4,
            color: COLORS.ink,
            align: "left",
            ...style,
        })) {
            drawLine(doc, line, x, top);
            top += line.height;
        }
        return top;
    };

    if (company) write(company, 72, { size: size + 3, bold: true });
    doc.rect(SIDE, 232, 44, 3).fill(look.accent);
    let y = write(kind, 250, { size: size + 3, color: look.accent, bold: true });
    const large = title.length > 110 ? 20 : title.length > 60 ? 25 : 30;
    y = write(title, y + 8, { size: large, leading: 1.2, bold: true });
    if (content.subtitle) y = write(content.subtitle, y + 10, { size: size + 3, color: COLORS.soft });

    if (mention) {
        const box = { size: size + 1, leading: 1.4 };
        const label = type.lines([{ text: mention }], TEXT_WIDTH, {
            ...box,
            color: COLORS.draft,
            bold: true,
        })[0]!;
        doc.roundedRect(SIDE, y + 24, label.width + 20, label.height + 10, 2).fill(COLORS.draftSoft);
        drawLine(doc, label, SIDE + 10, y + 29);
        write(
            wording.notApproved,
            y + 29,
            { ...box, size, color: COLORS.draft, leading: (box.size * 1.4) / size },
            SIDE + label.width + 32,
            TEXT_WIDTH - label.width - 32,
        );
    }

    const labelWidth = 92;
    const rows = details.map(([label, value]) => ({
        label: type.lines([{ text: label }], labelWidth, { size, leading: 1.4, color: COLORS.muted }),
        value: type.lines([{ text: value }], TEXT_WIDTH - labelWidth, {
            size,
            leading: 1.4,
            color: COLORS.ink,
            align: "left",
        }),
    }));
    const heightOf = (lines: Line[]) => lines.reduce((total, line) => total + line.height, 0) + 14;
    let top = HEIGHT - 84 - rows.reduce((total, row) => total + heightOf(row.value), 0);
    hairline(doc, SIDE, top, TEXT_WIDTH, COLORS.strong);
    for (const { label, value } of rows) {
        drawLine(doc, label[0]!, SIDE, top + 7);
        value.forEach((line, index) => drawLine(doc, line, SIDE + labelWidth, top + 7 + index * line.height));
        top += heightOf(value);
        hairline(doc, SIDE, top, TEXT_WIDTH, COLORS.line);
    }
}

/** The header and footer of every page but the cover. */
function running(
    doc: Doc,
    { title, company, mention, details, wording }: Prepared,
    type: Typesetter,
    page: number,
    total: number,
) {
    const style = { size: 8, leading: 1.4, color: COLORS.muted };
    const write = (text: string, top: number, width: number, more: Partial<TextStyle> = {}) => {
        const lines = type.lines([{ text }], width, { ...style, align: "left", ...more });
        if (lines.length > 1) return write(`${text.slice(0, -2).replace(/[\s….]+$/, "")}…`, top, width, more);
        drawLine(doc, lines[0]!, more.align === "right" ? WIDTH - SIDE - width : SIDE, top);
    };
    write(title, 42, TEXT_WIDTH - (mention ? 130 : 0));
    if (mention) write(mention, 42, 120, { align: "right", color: COLORS.draft, bold: true });
    hairline(doc, SIDE, 60, TEXT_WIDTH, COLORS.line);
    hairline(doc, SIDE, HEIGHT - 54, TEXT_WIDTH, COLORS.line);
    const version = details.find(([label]) => label === wording.version);
    const left = [company, version?.join(" ")].filter(Boolean).join(" · ");
    if (left) write(left, HEIGHT - 47, TEXT_WIDTH - 80);
    write(`${page} / ${total}`, HEIGHT - 47, 70, { align: "right" });
}

function contentsRows(
    { look, wording }: Prepared,
    type: Typesetter,
    entries: Entry[],
    pageOf: (index: number) => number,
): Row[] {
    const { size } = look.typeface;
    const title: Row[] = type
        .lines([{ text: wording.contents }], TEXT_WIDTH, {
            size: size + 7,
            leading: 1.5,
            color: COLORS.ink,
            bold: true,
        })
        .map((line) => ({
            height: line.height + 8,
            gap: 0,
            keep: true,
            draw: (doc, top) => drawLine(doc, line, SIDE, top),
        }));
    const listed = entries.flatMap(({ text, level, index }): Row[] => {
        const style: TextStyle = {
            size: level === 1 ? size : size - 0.5,
            leading: 1.5,
            color: level === 1 ? COLORS.ink : COLORS.soft,
            bold: level === 1,
        };
        const x = SIDE + (level - 1) * 16;
        const width = TEXT_WIDTH - (level - 1) * 16 - 40;
        const lines = type.lines([{ text }], width, { ...style, align: "left" });
        return lines.map((line, at) => ({
            height: line.height,
            gap: at ? 0 : level === 1 ? 7 : 2,
            keep: at < lines.length - 1,
            draw: (doc, top) => {
                drawLine(doc, line, x, top);
                doc.goTo(x, top, SIDE + TEXT_WIDTH - x, line.height, anchor(index));
                if (at < lines.length - 1) return;
                const number = type.lines([{ text: String(pageOf(index)) }], 30, {
                    ...style,
                    align: "right",
                })[0]!;
                drawLine(doc, number, SIDE + TEXT_WIDTH - 30, top);
                const from = x + line.width + 6;
                const to = SIDE + TEXT_WIDTH - number.width - 6;
                if (to > from)
                    doc.save()
                        .moveTo(to, top + line.baseline - 0.5)
                        .lineTo(from, top + line.baseline - 0.5)
                        .lineWidth(0.7)
                        .dash(0.7, { space: 3 })
                        .strokeColor(COLORS.strong)
                        .stroke()
                        .restore();
            },
        }));
    });
    return [...title, ...listed];
}

function signatureRows(
    { wording, parties, signatories, look }: Prepared,
    type: Typesetter,
    layout: BlockLayout,
    index: number,
): Row[] {
    const place = { x: SIDE, width: TEXT_WIDTH, color: COLORS.ink };
    const heading = layout.heading([{ text: wording.signatures }], 1, place, index);
    heading[0]!.gap = 36;
    const closing = layout.text([{ text: wording.place }], layout.body, place, 8);
    for (const row of closing) row.keep = true;

    const gutter = 18;
    const width = (TEXT_WIDTH - gutter) / 2;
    const inner = width - 24;
    const { size } = look.typeface;
    const names = parties.map((party) =>
        type.lines([{ text: party }], inner, {
            size: size + 0.5,
            leading: 1.35,
            color: COLORS.ink,
            bold: true,
            align: "left",
        }),
    );
    const label = (text: string) =>
        type.lines([{ text }], inner, {
            size: size - 0.5,
            leading: 1.4,
            color: COLORS.soft,
            align: "left",
        })[0]!;
    const fields = [wording.name, wording.role, wording.stamp].map(label);
    const signers = signatories.map(
        (signatory) =>
            signatory &&
            type.lines([{ text: signatory }], inner - fields[0]!.width - 6, {
                size: size - 0.5,
                leading: 1.4,
                color: COLORS.ink,
                align: "left",
            })[0]!,
    );
    const nameHeight = Math.max(
        ...names.map((lines) => lines.reduce((total, line) => total + line.height, 0)),
    );
    const height = 12 + nameHeight + 10 + 2 * 24 + 110;
    const boxes: Row = {
        height,
        gap: 14,
        draw: (doc, top) =>
            names.forEach((lines, column) => {
                const x = SIDE + column * (width + gutter);
                doc.lineWidth(0.7).roundedRect(x, top, width, height, 2).strokeColor(COLORS.strong).stroke();
                lines.forEach((line, at) => drawLine(doc, line, x + 12, top + 12 + at * line.height));
                fields.forEach((field, at) => {
                    const y = top + 12 + nameHeight + 10 + at * 24;
                    drawLine(doc, field, x + 12, y);
                    const signer = at === 0 && signers[column];
                    if (signer) drawLine(doc, signer, x + 12 + field.width + 6, y);
                    else if (at < 2)
                        hairline(
                            doc,
                            x + 12 + field.width + 6,
                            y + field.baseline + 2,
                            inner - field.width - 6,
                            COLORS.line,
                        );
                });
            }),
    };
    return [...heading, ...closing, boxes];
}
