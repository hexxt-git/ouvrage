import type { Mark, Node } from "@tiptap/pm/model";
import { TableMap } from "@tiptap/pm/tables";
import { writeCallout, writeImageWidth, writeTableSettings, type Callout } from "@ouvrage/shared";
import { isUnstored } from "./image";
import { MarkdownReader, trim } from "./read-markdown";

/** A stretch of text with the same marks, or something in the text that isn't text. */
type Run = { text: string | null; node: Node; marks: readonly Mark[] };

const EMPHASIS = ["bold", "italic", "strike"];
const isBreak = ({ node }: Run) => node.type.name === "hardBreak";
const has = (run: Run | undefined, mark: Mark) => Boolean(run && mark.isInSet(run.marks));

/**
 * A line as Markdown can say it: no space at the ends or around a break, and none in bold, italic or strikethrough
 * unless the words on both sides are too.
 */
function runsOf(content: Node[]): Run[] {
    const lines: Node[][] = [[]];
    const breaks: Node[] = [];
    for (const node of content)
        if (node.type.name === "image" && isUnstored(node.attrs.src)) continue;
        else if (node.type.name === "hardBreak") {
            breaks.push(node);
            lines.push([]);
        } else lines.at(-1)!.push(node);
    const runs = lines.flatMap((line, at): Run[] => [
        ...(at ? [{ text: null, node: breaks[at - 1]!, marks: [] }] : []),
        ...trim(line).flatMap((node): Run[] =>
            node.isText
                ? (node.text!.match(/\s+|\S(?:[\s\S]*\S)?/g) ?? []).map((text) => ({
                      text,
                      node,
                      marks: node.marks,
                  }))
                : [{ text: null, node, marks: node.marks }],
        ),
    ]);
    const joined: Run[] = [];
    runs.forEach((run, at) => {
        let { marks } = run;
        if (run.text !== null && !run.text.trim())
            marks = marks.filter(
                (mark) =>
                    !EMPHASIS.includes(mark.type.name) ||
                    (has(runs[at - 1], mark) && has(runs[at + 1], mark)),
            );
        const last = joined.at(-1);
        if (last && last.text !== null && run.text !== null && sameMarks(last.marks, marks))
            last.text += run.text;
        else joined.push({ ...run, marks });
    });
    return joined;
}

const sameMarks = (a: readonly Mark[], b: readonly Mark[]) =>
    a.length === b.length && a.every((mark) => mark.isInSet(b));

const sameRuns = (a: Run[], b: Run[]) =>
    a.length === b.length &&
    a.every((run, at) => {
        const other = b[at]!;
        if (!sameMarks(run.marks, other.marks) || run.text !== other.text) return false;
        return run.text !== null || run.node.sameMarkup(other.node);
    });

/** Every line of some blocks, whatever the blocks are. */
const linesIn = (nodes: Node[]): Run[][] =>
    nodes.flatMap((node) => {
        if (!node.isTextblock) return linesIn(children(node));
        const lines: Run[][] = [[]];
        for (const run of runsOf(children(node))) {
            if (isBreak(run)) lines.push([]);
            else lines.at(-1)!.push(run);
        }
        return lines;
    });

const sameLines = (a: Run[][], b: Run[][]) =>
    a.length === b.length && a.every((runs, at) => sameRuns(runs, b[at]!));

const children = (node: Node): Node[] => Array.from({ length: node.childCount }, (_, at) => node.child(at));

/** Each is tried when what the one before wrote wouldn't be read as the same text. */
const STYLES = [
    { escapeAll: false, italic: "*", html: false },
    { escapeAll: false, italic: "_", html: false },
    { escapeAll: true, italic: "*", html: false },
    { escapeAll: true, italic: "_", html: true },
] as const;
type Style = (typeof STYLES)[number];

function escapeText(text: string, { escapeAll }: Style) {
    const safe = text
        .replace(/\\(?=[!-/:-@[-`{-~]|$)/g, "\\\\")
        .replace(/`/g, "\\`")
        .replace(/&(?=#?\w+;)/g, "&amp;")
        .replace(/<(?=[a-z/!?])/gi, "&lt;")
        .replace(/(https?):(?=\/\/)/gi, "$1\\:")
        .replace(/\bwww\.(?=\w)/gi, "www\\.")
        .replace(/(?<=[\w.+-])@(?=[\w-]+\.\w)/g, "\\@");
    if (escapeAll) return safe.replace(/[*_[\]~]/g, "\\$&");
    return safe
        .replace(/(?<!\s)\*|\*(?!\s)/g, "\\*")
        .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, "\\_")
        .replace(/~~/g, "\\~\\~")
        .replace(/\](?=[([])/g, "\\]");
}

/** What would start a block, at the start of a line. */
const escapeStart = (text: string) =>
    text
        .replace(/^(#{1,6})(?=\s|$)/, "\\$1")
        .replace(/^([-+>])(?=\s|$)|^>/, (mark) => `\\${mark}`)
        .replace(/^(\d{1,9})([.)])(?=\s|$)/, "$1\\$2")
        .replace(/^(?==+\s*$|-[-\s]*$|~~~|\[[ xX]\]\s|\[!)/, "\\");

const address = (href: string) => (/[\s()]/.test(href) && !/[<>\n]/.test(href) ? `<${href}>` : href);
const quoted = (title: string) => ` "${title.replace(/["\\]/g, "\\$&")}"`;

const BARE = /^(?:https?:\/\/[^\s<>()*_~[\]|\\]*[\w/]|[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]+)$/i;

function writeImage({ attrs }: Node) {
    const title = attrs.width ? writeImageWidth(attrs.width) : attrs.title;
    const alt = String(attrs.alt ?? "")
        .replace(/[\\[\]]/g, "\\$&")
        .replace(/\s+/g, " ");
    return `![${alt}](${address(attrs.src)}${title ? quoted(title) : ""})`;
}

function wrap(mark: Mark, runs: Run[], style: Style, rest: readonly Mark[]): string {
    const { name } = mark.type;
    if (name === "code") {
        const text = runs.map(({ text }) => text ?? "").join("");
        const fence = "`".repeat(Math.max(0, ...(text.match(/`+/g) ?? []).map((ticks) => ticks.length)) + 1);
        const pad = /^`|`$|^ .* $/.test(text) ? " " : "";
        return `${fence}${pad}${text}${pad}${fence}`;
    }
    const inner = writeRuns(runs, style, [...rest, mark]);
    if (name === "link") {
        const { href } = mark.attrs;
        const text = runs.length === 1 && runs[0]!.marks.length === 1 ? runs[0]!.text : null;
        if (!style.escapeAll && text !== null && BARE.test(text) && [text, `mailto:${text}`].includes(href))
            return text;
        return `[${inner}](${address(href)})`;
    }
    if (style.html) {
        const tag = { bold: "strong", italic: "em", strike: "del" }[name];
        return tag ? `<${tag}>${inner}</${tag}>` : inner;
    }
    const sign = { bold: "**", italic: style.italic, strike: "~~" }[name] ?? "";
    return sign + inner + sign;
}

/** The mark that goes on for longest is written around the others. */
function writeRuns(runs: Run[], style: Style, done: readonly Mark[] = []): string {
    let written = "";
    for (let at = 0; at < runs.length;) {
        const run = runs[at]!;
        const left = run.marks.filter((mark) => !mark.isInSet(done));
        if (!left.length) {
            if (run.text !== null) written += escapeText(run.text, style);
            else if (isBreak(run)) written += "\n";
            else if (run.node.type.name === "image") written += writeImage(run.node);
            at++;
            continue;
        }
        let [outer, end] = [left[0]!, at];
        for (const mark of left) {
            let to = at + 1;
            while (has(runs[to], mark)) to++;
            if (to > end) [outer, end] = [mark, to];
        }
        written += wrap(outer, runs.slice(at, end), style, done);
        at = end;
    }
    return written;
}

const lines = (text: string, joint: string, first = true) =>
    text
        .split("\n")
        .map((line, at) => (first || at ? escapeStart(line) : line))
        .join(joint);

/** Writes blocks as Markdown that is read back as the same blocks. */
export class MarkdownWriter {
    private readonly known = new WeakMap<Node, string>();

    constructor(private readonly reader: MarkdownReader) {}

    /** Some blocks, each written the one way this writer has. */
    blocks(nodes: Node[]): string {
        const kept = [...nodes];
        while (kept.length && isEmptyLine(kept.at(-1)!)) kept.pop();
        while (kept.length > 1 && isEmptyLine(kept[0]!)) kept.shift();
        let written = "";
        let marker: string | null = null;
        for (const node of kept) {
            if (isEmptyLine(node)) {
                written += "\n\n";
                continue;
            }
            const text = this.block(node, marker);
            written += (written ? "\n\n" : "") + text;
            marker = markerOf(text, node);
        }
        return written;
    }

    /** `after` is the marker of the list just before, which this one mustn't be taken for a part of. */
    block(node: Node, after: string | null = null): string {
        const other = after !== null && LISTS.includes(node.type.name);
        const known = other ? undefined : this.known.get(node);
        if (known !== undefined) return known;
        const text = this.write(node, after);
        if (!other) this.known.set(node, text);
        return text;
    }

    private write(node: Node, after: string | null): string {
        switch (node.type.name) {
            case "paragraph":
                return this.line(node);
            case "heading":
                return this.line(node, `${"#".repeat(node.attrs.level)} `);
            case "bulletList":
            case "taskList":
            case "orderedList":
                return this.list(node, after);
            case "blockquote": {
                const inside = this.blocks(children(node));
                const callout = node.attrs.callout as Callout | null;
                return [
                    ...(callout ? [writeCallout(callout)] : []),
                    ...(inside || !callout ? inside.split("\n") : []),
                ]
                    .map((line) => `> ${line}`.trimEnd())
                    .join("\n");
            }
            case "codeBlock": {
                const text = node.textContent;
                const longest = Math.max(2, ...(text.match(/`{3,}/g) ?? []).map((ticks) => ticks.length));
                const fence = "`".repeat(longest + 1);
                return `${fence}${node.attrs.language ?? ""}\n${text}${text ? "\n" : ""}${fence}`;
            }
            case "horizontalRule":
                return "---";
            case "table":
                return this.table(node);
            default:
                return node.isTextblock ? this.line(node) : this.blocks(children(node));
        }
    }

    /** One line of text; `hashes` are in front of a heading. */
    private line(node: Node, hashes = ""): string {
        const runs = runsOf(children(node)).map((run) =>
            hashes && isBreak(run) ? { ...run, text: " ", node: run.node.type.schema.text(" ") } : run,
        );
        let text = "";
        for (const style of STYLES) {
            const written = writeRuns(runs, style);
            text = hashes
                ? (hashes + written.replace(/(?<=\s|^)#(?=#*$)/, "\\#")).trimEnd()
                : lines(written, "\\\n");
            const read = this.reader.read(text).groups.flatMap(({ nodes }) => nodes);
            if (read.length === 1 && read[0]!.isTextblock && sameRuns(runsOf(children(read[0]!)), runs))
                break;
        }
        return text;
    }

    private list(list: Node, after: string | null): string {
        const task = list.type.name === "taskList";
        const ordered = list.type.name === "orderedList";
        const sign = ordered ? (after === "." ? ")" : ".") : after === "-" ? "*" : "-";
        const start = Number(list.attrs.start ?? 1);
        return children(list)
            .map((item, at) => {
                const marker = ordered ? `${start + at}${sign} ` : `${sign} `;
                const box = task ? `[${item.attrs.checked ? "x" : " "}] ` : "";
                const [first, ...rest] = children(item);
                const bare = isEmptyLine(first!);
                const under = rest.filter((node) => !isEmptyLine(node));
                let text = box + (bare ? (under.length && !task ? "" : "&nbsp;") : this.block(first!));
                let sign_: string | null = null;
                under.forEach((node, index) => {
                    const written = this.block(node, sign_);
                    const close = index === 0 && LISTS.includes(node.type.name);
                    text += (text ? (close ? "\n" : "\n\n") : "") + written;
                    sign_ = markerOf(written, node);
                });
                return marker + text.replace(/\n(?=[^\n])/g, `\n${" ".repeat(marker.length)}`);
            })
            .join("\n");
    }

    private table(table: Node): string {
        const map = TableMap.get(table);
        const grid = Array.from({ length: map.height }, (_, row) =>
            Array.from({ length: map.width }, (_, column) => {
                const at = row * map.width + column;
                const position = map.map[at]!;
                // A merged cell is written where it starts.
                return map.map.indexOf(position) === at ? table.nodeAt(position) : null;
            }),
        );
        const header = table.firstChild!.firstChild!.type.name === "tableHeader";
        const settings = writeTableSettings({
            widths: grid[0]!.map((cell) => (cell?.attrs.colwidth as number[] | null)?.[0] ?? null),
            header,
        });
        const row = (cells: string[]) => `| ${cells.join(" | ")} |`;
        const rows = grid.map((cells) => row(cells.map((cell) => (cell ? this.cell(cell) : ""))));
        const rules = grid[0]!.map((cell) => {
            const { align } = cell?.attrs ?? {};
            return align === "center"
                ? ":---:"
                : align === "right"
                  ? "---:"
                  : align === "left"
                    ? ":---"
                    : "---";
        });
        return [
            ...(settings ? [settings] : []),
            header ? rows.shift()! : row(rules.map(() => "")),
            row(rules),
            ...rows,
        ].join("\n");
    }

    private cell(cell: Node): string {
        const known = this.known.get(cell);
        if (known !== undefined) return known;
        const content = children(cell);
        let text = "";
        for (const style of STYLES) {
            text = this.cellLines(content, style).join("<br>");
            if (sameLines(linesIn(this.reader.cell(text)), linesIn(content))) break;
        }
        // Marked takes them out again before it reads the cell.
        text = text.replace(/\|/g, "\\|").trim();
        this.known.set(cell, text);
        return text;
    }

    private cellLines(nodes: Node[], style: Style, depth = 0): string[] {
        return nodes.flatMap((node): string[] => {
            if (node.isTextblock) return lines(writeRuns(runsOf(children(node)), style), "\n").split("\n");
            if (!LISTS.includes(node.type.name)) return this.cellLines(children(node), style, depth);
            const indent = "  ".repeat(depth);
            return children(node).flatMap((item, at) => {
                const [first, ...rest] = children(item);
                const marker =
                    node.type.name === "orderedList"
                        ? `${Number(node.attrs.start ?? 1) + at}. `
                        : node.type.name === "taskList"
                          ? `- [${item.attrs.checked ? "x" : " "}] `
                          : "- ";
                const [line, ...more] = this.cellLines([first!], style);
                return [
                    `${indent}${marker}${line || "&nbsp;"}`,
                    ...more,
                    ...this.cellLines(rest, style, depth + 1),
                ];
            });
        });
    }
}

const LISTS = ["bulletList", "orderedList", "taskList"];

/** Nothing to write: an image still on its way isn't written either. */
export const isEmptyLine = (node: Node) =>
    node.type.name === "paragraph" &&
    (!node.childCount ||
        children(node).every(({ type, attrs }) => type.name === "image" && isUnstored(attrs.src)));

/** How a list that was just written marks its items: `-`, `*`, `+`, `.` or `)`. */
export const markerOf = (text: string, node: Node): string | null =>
    LISTS.includes(node.type.name)
        ? (/^\s*(?:([-*+])|\d+([.)]))/.exec(text)?.slice(1).find(Boolean) ?? null)
        : null;
