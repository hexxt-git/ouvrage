import bidiFactory from "bidi-js";
import * as fontkit from "fontkit";
import { LineBreaker } from "linebreak";
import type { Inline, Span } from "../content.js";
import { CODE_FONT, COLORS, FALLBACK_FONT, fontFile, type Typeface } from "../look.js";
import { isRightToLeft } from "../text.js";

const bidi = bidiFactory();

export type TextStyle = {
    size: number;
    /** Line height, as a multiple of the size. */
    leading: number;
    color: string;
    bold?: boolean;
    /** Left also means left to right; unset, the text's own direction decides both. */
    align?: "left" | "center" | "right";
    /** Keeps every space, for code. */
    code?: boolean;
};

/** Text in one font and one direction, short enough that a line only breaks between two of them. */
type Piece = {
    text: string;
    font: string;
    size: number;
    level: number;
    span: Span;
    width: number;
    /** A line may end after it, or must. */
    after: "no" | "may" | "must";
};

type Run = { text: string; font: string; size: number; x: number; width: number; span: Span };
export type Line = { runs: Run[]; height: number; baseline: number; color: string; width: number };

const opened = new Map<string, fontkit.Font>();

function open(name: string): fontkit.Font {
    const known = opened.get(name);
    if (known) return known;
    const font = fontkit.create(fontFile(name)) as fontkit.Font;
    opened.set(name, font);
    return font;
}

const ARABIC = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufefc]/;
/**
 * PDF readers turn the letters of an Arabic ligature around when text is copied, so only the compulsory
 * ones (lam and alef) are kept. Undefined elsewhere: pdfkit then shapes word by word, and keeps them.
 */
const featuresOf = (text: string) => (ARABIC.test(text) ? { liga: false, dlig: false } : undefined);
const MARK = /\p{M}/u;
/** Joiners, variation selectors and direction marks: they act on their neighbours and have no shape. */
const INVISIBLE = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufe00-\ufe0f\ufeff]/;
const CODE_SCALE = 0.9;

/** Shapes, measures and breaks text, for one document's typeface. */
export class Typesetter {
    private widths = new Map<string, number>();

    constructor(private typeface: Typeface) {}

    measure(text: string, font: string, size: number) {
        const key = `${font}|${text}`;
        let width = this.widths.get(key);
        if (width === undefined) {
            const face = open(font);
            width = face.layout(text, featuresOf(text)).advanceWidth / face.unitsPerEm;
            this.widths.set(key, width);
        }
        return width * size;
    }

    private fontFor(character: string, span: Span, bold: boolean): string {
        if (ARABIC.test(character)) return this.typeface.arabic[bold ? "bold" : "regular"];
        const face = span.italic ? (bold ? "boldItalic" : "italic") : bold ? "bold" : "regular";
        const own = span.code ? CODE_FONT : this.typeface.files[face];
        const point = character.codePointAt(0)!;
        if (open(own).hasGlyphForCodePoint(point)) return own;
        return open(FALLBACK_FONT).hasGlyphForCodePoint(point) ? FALLBACK_FONT : own;
    }

    private pieces(text: Inline, style: TextStyle, rightToLeft: boolean): Piece[] {
        const whole = text.map((span) => span.text).join("");
        const { levels } = bidi.getEmbeddingLevels(whole, rightToLeft ? "rtl" : "ltr");
        const breaks = new Map<number, "may" | "must">();
        const breaker = new LineBreaker(whole);
        for (let next = breaker.nextBreak(); next; next = breaker.nextBreak())
            breaks.set(next.position, next.required && next.position < whole.length ? "must" : "may");

        const pieces: Piece[] = [];
        let at = 0;
        for (const span of text) {
            const bold = Boolean(span.bold || style.bold);
            const size = span.code && !style.code ? style.size * CODE_SCALE : style.size;
            let piece: Piece | undefined;
            for (const character of span.text) {
                const level = levels[at]!;
                const start = at;
                at += character.length;
                const after = breaks.get(at) ?? "no";
                if (character === "\n" || INVISIBLE.test(character)) {
                    if (after === "must") {
                        if (!piece)
                            pieces.push(
                                (piece = this.piece("", this.fontFor(" ", span, bold), size, level, span)),
                            );
                        piece.after = "must";
                    }
                    if (character === "\n") piece = undefined;
                    continue;
                }
                const font = piece && MARK.test(character) ? piece.font : this.fontFor(character, span, bold);
                const apart =
                    !piece ||
                    piece.after !== "no" ||
                    piece.font !== font ||
                    piece.level !== level ||
                    // A right-to-left space is drawn alone, or the words on either side would swap.
                    (level % 2 === 1 && (character === " " || whole[start - 1] === " "));
                if (apart) pieces.push((piece = this.piece("", font, size, level, span)));
                piece!.text += character;
                piece!.after = after;
            }
        }
        for (const piece of pieces) {
            if (piece.level % 2 === 1 && !ARABIC.test(piece.text))
                piece.text = [...piece.text]
                    .reverse()
                    .map((c) => bidi.getMirroredCharacter(c) ?? c)
                    .join("");
            piece.width = this.measure(piece.text, piece.font, piece.size);
        }
        return pieces;
    }

    private piece(text: string, font: string, size: number, level: number, span: Span): Piece {
        return { text, font, size, level, span, width: 0, after: "no" };
    }

    /** The width of the widest word, and of the text on one line: what a table's column needs. */
    extent(text: Inline, style: TextStyle) {
        let word = 0;
        let line = 0;
        let widestWord = 0;
        let widestLine = 0;
        for (const piece of this.pieces(text, style, false)) {
            word += piece.width;
            line += piece.width;
            widestWord = Math.max(widestWord, word);
            widestLine = Math.max(widestLine, line);
            if (piece.after !== "no") word = 0;
            if (piece.after === "must") line = 0;
        }
        return { word: widestWord, line: widestLine };
    }

    lines(text: Inline, width: number, style: TextStyle): Line[] {
        const rightToLeft =
            !style.code && style.align !== "left" && isRightToLeft(text.map((span) => span.text).join(""));
        const pieces = this.pieces(text, style, rightToLeft);
        const lines: Piece[][] = [];
        let line: Piece[] = [];
        let used = 0;
        let word: Piece[] = [];

        const endLine = () => {
            lines.push(line);
            line = [];
            used = 0;
        };
        const placeWord = () => {
            const visible = sum(word) - trailingSpace(word, this);
            if (line.length && used + visible > width + 0.01) endLine();
            if (visible > width)
                for (const part of word.flatMap((piece) => this.cut(piece, width))) {
                    if (line.length && used + part.width > width) endLine();
                    line.push(part);
                    used += part.width;
                }
            else {
                line.push(...word);
                used += sum(word);
            }
            word = [];
        };

        for (const piece of pieces) {
            word.push(piece);
            if (piece.after === "no") continue;
            placeWord();
            if (piece.after === "must") endLine();
        }
        if (word.length) placeWord();
        if (line.length || !lines.length) endLine();
        return lines.map((pieces) => this.set(pieces, width, style, rightToLeft));
    }

    /** A word wider than its line is cut where it fits, for want of a better place. */
    private cut(piece: Piece, width: number): Piece[] {
        if (piece.width <= width) return [piece];
        const parts: Piece[] = [];
        let text = "";
        for (const character of piece.text) {
            if (text && this.measure(text + character, piece.font, piece.size) > width) {
                parts.push({ ...piece, text, width: this.measure(text, piece.font, piece.size) });
                text = "";
            }
            text += character;
        }
        parts.push({ ...piece, text, width: this.measure(text, piece.font, piece.size) });
        return parts;
    }

    /** Puts a line's pieces in the order they are seen, and gives each its place. */
    private set(line: Piece[], width: number, style: TextStyle, rightToLeft: boolean): Line {
        const pieces = line.map((piece) => ({ ...piece }));
        while (pieces.length && !style.code) {
            const last = pieces.at(-1)!;
            last.text = last.level % 2 ? last.text.replace(/^ +/, "") : last.text.replace(/ +$/, "");
            if (last.text) {
                last.width = this.measure(last.text, last.font, last.size);
                break;
            }
            pieces.pop();
        }
        reorder(pieces);

        const runs: Run[] = [];
        for (const [index, piece] of pieces.entries()) {
            const before = runs.at(-1);
            const joins =
                before &&
                before.span === piece.span &&
                before.font === piece.font &&
                piece.level % 2 === 0 &&
                pieces[index - 1]!.level === piece.level;
            if (joins) {
                before.text += piece.text;
                before.width = this.measure(before.text, before.font, before.size);
            } else {
                const { text, font, size, span, width } = piece;
                runs.push({ text, font, size, span, width, x: 0 });
            }
        }
        const used = sum(runs);
        const align = style.align ?? (rightToLeft ? "right" : "left");
        let x = align === "right" ? width - used : align === "center" ? (width - used) / 2 : 0;
        for (const run of runs) {
            run.x = x;
            x += run.width;
        }
        const height = style.size * style.leading;
        return { runs, height, baseline: height / 2 + style.size * 0.34, color: style.color, width: used };
    }
}

const sum = (parts: { width: number }[]) => parts.reduce((total, part) => total + part.width, 0);

function trailingSpace(word: Piece[], type: Typesetter) {
    const last = word.at(-1)!;
    const bare = last.level % 2 ? last.text.replace(/^ +/, "") : last.text.replace(/ +$/, "");
    return last.width - (bare ? type.measure(bare, last.font, last.size) : 0);
}

/** Rule L2 of the Unicode bidirectional algorithm. */
function reorder(pieces: Piece[]) {
    const highest = Math.max(0, ...pieces.map((piece) => piece.level));
    for (let level = highest; level > 0; level--)
        for (let start = 0; start < pieces.length; start++) {
            let end = start;
            while (end < pieces.length && pieces[end]!.level >= level) end++;
            if (end === start) continue;
            pieces.splice(start, end - start, ...pieces.slice(start, end).reverse());
            start = end;
        }
}

export function drawLine(doc: PDFKit.PDFDocument, line: Line, x: number, top: number) {
    const y = top + line.baseline;
    for (const { text, font, size, span, width, x: offset } of line.runs) {
        const left = x + offset;
        if (span.code) doc.rect(left - 1.5, y - size * 0.95, width + 3, size * 1.3).fill(COLORS.band);
        doc.font(font)
            .fontSize(size)
            .fillColor(span.href ? COLORS.link : line.color)
            .text(text, left, y, {
                lineBreak: false,
                baseline: "alphabetic",
                features: featuresOf(text) as never,
            });
        const stroke = (height: number) =>
            doc
                .moveTo(left, y + height)
                .lineTo(left + width, y + height)
                .lineWidth(0.5)
                .strokeColor(span.href ? COLORS.link : line.color)
                .stroke();
        if (span.strike) stroke(-size * 0.28);
        if (span.href) {
            stroke(size * 0.14);
            doc.link(left, y - size, width, size * 1.3, span.href);
        }
    }
}
