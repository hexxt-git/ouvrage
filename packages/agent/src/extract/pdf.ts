import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { createCanvas } from "@napi-rs/canvas";
import { getDocument, OPS, Util, VerbosityLevel, type PDFPageProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { PAGES_MAX, PICTURES_MAX, UnreadableFileError, type Extracted, type Piece } from "./types.js";

const FOLDER = dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json"));
/** The longest side of a page drawn for the model, in pixels: about 170 dots per inch on A4. */
const SIDE = 2000;

type Word = { text: string; x: number; end: number; y: number; size: number };
type Line = { cells: string[]; text: string; x: number; end: number; y: number; size: number };

/** The lines of a page, from words that only have a place. A wide gap in a line starts another cell. */
function linesOf(words: Word[]): Line[] {
    const rows: Word[][] = [];
    for (const word of words.filter(({ text }) => text.trim()).toSorted((a, b) => b.y - a.y || a.x - b.x)) {
        const row = rows.at(-1);
        if (row && Math.abs(row[0]!.y - word.y) < Math.max(2, word.size * 0.4)) row.push(word);
        else rows.push([word]);
    }
    return rows.map((row) => {
        const inOrder = row.toSorted((a, b) => a.x - b.x);
        const cells: string[] = [];
        let end = -Infinity;
        for (const { text, x, end: until, size } of inOrder) {
            const gap = x - end;
            if (!cells.length || gap > size * 1.8) cells.push(text);
            else
                cells[cells.length - 1] +=
                    gap > size * 0.15 && !/\s$/.test(cells.at(-1)!) ? ` ${text}` : text;
            end = Math.max(end, until);
        }
        const size = Math.max(...row.map((word) => word.size));
        const tidy = cells.map((cell) => cell.replace(/\s+/g, " ").trim());
        return { cells: tidy, text: tidy.join("  "), x: inOrder[0]!.x, end, y: row[0]!.y, size };
    });
}

/** Three lines in a row with cells: a table, or columns, whose order the words alone don't tell. */
const hasColumns = (lines: Line[]) =>
    lines.some((_, at) => at >= 2 && lines.slice(at - 2, at + 1).every(({ cells }) => cells.length > 1));

const median = (numbers: number[]) => numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length / 2)] ?? 0;

/** Lines as Markdown: paragraphs put back together, headings told by their size. */
function markdownOf(lines: Line[], body: number): string {
    const right = Math.max(...lines.map(({ end }) => end));
    const left = Math.min(...lines.map(({ x }) => x));
    let made = "";
    lines.forEach((line, at) => {
        const before = lines[at - 1];
        const text = line.text.replace(/^[•●▪■◦‣·]\s*/, "- ");
        const heading = line.size > body * 1.18 && text.length < 160;
        const wasHeading = before && before.size > body * 1.18 && before.text.length < 160;
        const item = /^(?:[-–—]|\d+(?:\.\d+)*[.)]|[a-z]\))\s/i.test(text);
        const near = before && before.y - line.y < Math.max(before.size, line.size) * 1.75;
        const full = before && before.end > right - (right - left) * 0.12;
        if (!before) made = heading ? `## ${text}` : text;
        else if (heading)
            made += wasHeading && near && before.size === line.size ? ` ${text}` : `\n\n## ${text}`;
        else if (!near || wasHeading) made += `\n\n${text}`;
        else if (full && !item) made += /\p{L}-$/u.test(made) ? text : ` ${text}`;
        else made += `\n${text}`;
    });
    return made;
}

/** Running heads and feet: the same first or last line on most pages, whatever number it holds. */
function withoutRunning(pages: Line[][]): Line[][] {
    if (pages.length < 3) return pages;
    const key = (line: Line | undefined) => line?.text.replace(/\d+/g, "#") ?? "";
    const counts = new Map<string, number>();
    const ends = (lines: Line[]) =>
        new Set([0, 1, lines.length - 2, lines.length - 1].map((at) => key(lines[at])));
    for (const lines of pages) for (const own of ends(lines)) counts.set(own, (counts.get(own) ?? 0) + 1);
    const running = new Set(
        [...counts].filter(([own, count]) => own && count > pages.length * 0.6).map(([own]) => own),
    );
    return pages.map((lines) =>
        lines.filter((line, at) => !((at < 2 || at >= lines.length - 2) && running.has(key(line)))),
    );
}

/** The share of the page its largest picture covers. */
async function covered(page: PDFPageProxy): Promise<number> {
    const { fnArray, argsArray } = await page.getOperatorList();
    const { width, height } = page.getViewport({ scale: 1 });
    let matrix = [1, 0, 0, 1, 0, 0];
    const kept: number[][] = [];
    let largest = 0;
    fnArray.forEach((operation, at) => {
        if (operation === OPS.save) kept.push(matrix);
        else if (operation === OPS.restore) matrix = kept.pop() ?? matrix;
        else if (operation === OPS.transform) matrix = Util.transform(matrix, argsArray[at] as number[]);
        else if (
            operation === OPS.paintImageXObject ||
            operation === OPS.paintInlineImageXObject ||
            operation === OPS.paintImageMaskXObject
        )
            largest = Math.max(largest, Math.abs(matrix[0]! * matrix[3]! - matrix[1]! * matrix[2]!));
    });
    return largest / (width * height);
}

async function draw(page: PDFPageProxy): Promise<Uint8Array> {
    const size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(3, SIDE / Math.max(size.width, size.height)) });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvas: canvas as never, viewport, background: "#fff" }).promise;
    return canvas.encode("jpeg", 80);
}

/** Letters a font draws without saying which they are. */
const isGarbled = (text: string) => {
    const odd = text.match(/[\ufffd\ue000-\uf8ff\u0000-\u0008]/g)?.length ?? 0;
    return odd > text.length * 0.05;
};

export async function pdf(bytes: Uint8Array): Promise<Extracted> {
    const loading = getDocument({
        data: bytes.slice(),
        cMapUrl: `${join(FOLDER, "cmaps")}/`,
        cMapPacked: true,
        standardFontDataUrl: `${join(FOLDER, "standard_fonts")}/`,
        wasmUrl: `${join(FOLDER, "wasm")}/`,
        iccUrl: `${join(FOLDER, "iccs")}/`,
        useSystemFonts: false,
        maxImageSize: 80_000_000,
        verbosity: VerbosityLevel.ERRORS,
    });
    const document = await loading.promise.catch((error: Error) => {
        throw new UnreadableFileError(
            error.name === "PasswordException" ? "the PDF is locked with a password" : "the PDF is damaged",
        );
    });
    try {
        const count = Math.min(document.numPages, PAGES_MAX);
        const pages: { lines: Line[]; scanned: boolean }[] = [];
        for (let number = 1; number <= count; number++) {
            const page = await document.getPage(number);
            const { items } = await page.getTextContent();
            const words = items.flatMap((item): Word[] => {
                if (!("str" in item)) return [];
                const [, , c = 0, d = 0, x = 0, y = 0] = item.transform as number[];
                return [
                    {
                        text: item.str,
                        x,
                        end: x + item.width,
                        y,
                        size: Math.hypot(c, d) || item.height || 10,
                    },
                ];
            });
            const lines = linesOf(words);
            const text = lines.map((line) => line.text).join("\n");
            // A scan may carry words some program guessed: the picture is surer.
            const scanned =
                !text || isGarbled(text) || (await covered(page)) > (text.length < 40 ? 0.05 : 0.6);
            pages.push({ lines, scanned });
            page.cleanup();
        }
        const bare = withoutRunning(pages.map(({ lines }) => lines));
        const body = median(
            bare.flatMap((lines) =>
                lines.flatMap(({ size, text }) =>
                    Array.from({ length: Math.ceil(text.length / 20) }, () => size),
                ),
            ),
        );

        const pieces: Piece[] = [];
        let drawn = 0;
        let left = document.numPages - count;
        // Scans come first in what may be drawn: a table still has its words.
        let forTables = PICTURES_MAX - pages.filter(({ scanned }) => scanned).length;
        for (const [at, { scanned }] of pages.entries()) {
            const lines = bare[at]!;
            const table = !scanned && hasColumns(lines) && forTables-- > 0;
            const text = scanned || !lines.length ? "" : markdownOf(lines, body);
            let image: Uint8Array | null = null;
            if ((scanned && drawn < PICTURES_MAX) || table) {
                const page = await document.getPage(at + 1);
                // An empty page has nothing to look at.
                const { fnArray } = await page.getOperatorList();
                if (fnArray.length) {
                    image = await draw(page);
                    drawn++;
                }
                page.cleanup();
            } else if (scanned) left++;
            if (text || image) pieces.push({ page: at + 1, text, image });
        }
        return { pieces, leftOut: [{ what: "pages", count: left }] };
    } finally {
        await loading.destroy();
    }
}
