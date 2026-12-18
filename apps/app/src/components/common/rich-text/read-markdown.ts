import type { Node, Schema } from "@tiptap/pm/model";
import { Lexer, Marked, type Token, type Tokens } from "marked";
import { readCallout, readImageWidth, readTableSettings } from "@ouvrage/shared";
import { readHtml } from "./read-html";

/** A lexer of our own: the shared one takes on whatever other code registers on it. */
const { defaults } = new Marked({ gfm: true });

/** Blocks next to each other in a text, and how they were written. */
export type Group = {
    nodes: Node[];
    source: string;
    /** What stood between this group and the one before. */
    gap: string;
    /** The empty paragraphs the gap holds. */
    empty: number;
};
export type Reading = {
    groups: Group[];
    /** Links lead to addresses given elsewhere in the text, so no block can be moved as it was written. */
    defined: boolean;
};

/** Stands before a character that was escaped, where one at the start of a line would mean something. */
const ESCAPED = "\ue000";
const HARD_SPACE = /^(?:&nbsp;|\u00a0|\s)+$/;

let decoder: HTMLTextAreaElement | undefined;
function decode(text: string) {
    if (!/&#?\w+;/.test(text)) return text;
    decoder ??= document.createElement("textarea");
    decoder.innerHTML = text.replace(/</g, "&lt;");
    return decoder.value;
}

const RAISED: Record<string, string> = {
    0: "⁰",
    1: "¹",
    2: "²",
    3: "³",
    4: "⁴",
    5: "⁵",
    6: "⁶",
    7: "⁷",
    8: "⁸",
    9: "⁹",
};
const LOWERED: Record<string, string> = {
    0: "₀",
    1: "₁",
    2: "₂",
    3: "₃",
    4: "₄",
    5: "₅",
    6: "₆",
    7: "₇",
    8: "₈",
    9: "₉",
};
const digits = (text: string, as: Record<string, string>) => text.replace(/\d/g, (digit) => as[digit]!);

const TAGS: Record<string, string> = {
    b: "bold",
    strong: "bold",
    i: "italic",
    em: "italic",
    s: "strike",
    del: "strike",
    strike: "strike",
    code: "code",
};
/** Tags around other blocks, which say nothing by themselves. */
const LAYOUT =
    /^(?:<(?:br|\/?(?:div|section|article|center|p|span|details|summary|figure))(?:\s[^>]*)?\/?>\s*)*$/i;
const PLAIN_TAGS = ["u", "ins", "mark", "span", "sup", "sub", "small", "font"];

const attribute = (tag: string, name: string) => {
    const [, double, single] = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag) ?? [];
    const value = double ?? single;
    return value === undefined ? null : decode(value);
};

/** Reads Markdown into what `schema` can hold. What it can't hold keeps its words. */
export class MarkdownReader {
    constructor(private readonly schema: Schema) {}

    /** The whole text, as blocks that remember how they were written. */
    read(markdown: string): Reading {
        const groups: Group[] = [];
        let defined = false;
        let gap = "";
        let spaced = 0;
        let settings: { raw: string; said: string } | null = null;
        const add = (token: Token, raw: string, nodes: Node[]) => {
            const source = raw.replace(/\n+$/, "");
            const empty = groups.length ? spaced + Math.max(0, emptyLines(gap)) : 0;
            groups.push({ nodes, source, gap, empty });
            gap = raw.slice(source.length);
            spaced = 0;
        };
        for (const token of new Lexer(defaults).lex(markdown)) {
            if (settings && token.type !== "table") {
                gap += settings.raw;
                settings = null;
            }
            if (token.type === "space") gap += token.raw;
            else if (token.type === "def") {
                defined = true;
                gap += token.raw;
            } else if (token.type === "html" && /^\s*<!--/.test(token.raw)) {
                if (readTableSettings(token.raw)) settings = { raw: token.raw, said: token.raw };
                else gap += token.raw;
            } else if (token.type === "paragraph" && HARD_SPACE.test(token.raw)) {
                gap += token.raw;
                spaced++;
            } else if (token.type === "table") {
                add(
                    token,
                    (settings?.raw ?? "") + token.raw,
                    this.table(token as Tokens.Table, settings?.said),
                );
                settings = null;
            } else {
                const nodes = this.block(token);
                if (nodes.length) add(token, token.raw, nodes);
                else gap += token.raw;
            }
        }
        return { groups, defined };
    }

    /** The blocks inside another, or of a text whose writing doesn't matter. */
    blocks(tokens: Token[]): Node[] {
        const nodes: Node[] = [];
        let said: string | undefined;
        for (const token of tokens) {
            if (token.type === "html" && readTableSettings(token.raw)) {
                said = token.raw;
                continue;
            }
            if (token.type === "space" && nodes.length && token !== tokens.at(-1))
                for (let at = emptyLines(token.raw); at > 0; at--) nodes.push(this.paragraph([]));
            nodes.push(
                ...(token.type === "table" ? this.table(token as Tokens.Table, said) : this.block(token)),
            );
            said = undefined;
        }
        return nodes;
    }

    private make(name: string, attrs: Record<string, unknown> | null, content: Node[]): Node {
        return this.schema.nodes[name]!.create(attrs, content);
    }

    private paragraph(content: Node[]) {
        return this.make("paragraph", null, content);
    }

    private marked(node: Node, name: string, attrs?: Record<string, unknown>): Node {
        const type = this.schema.marks[name];
        return type && node.isText ? node.mark(type.create(attrs).addToSet(node.marks)) : node;
    }

    private block(token: Token): Node[] {
        const { nodes } = this.schema;
        switch (token.type) {
            case "space":
            case "def":
            case "checkbox":
                return [];
            case "heading": {
                const text = this.inline(token.tokens ?? []).map((node) =>
                    node.type.name === "hardBreak" ? this.schema.text(" ") : node,
                );
                if (nodes.heading) return [this.make("heading", { level: Math.min(token.depth, 4) }, text)];
                return [this.paragraph(text.map((node) => this.marked(node, "bold")))];
            }
            case "list":
                return this.list(token as Tokens.List);
            case "blockquote": {
                const inside = this.quote(token as Tokens.Blockquote);
                if (!nodes.blockquote) return inside.content;
                return [this.make("blockquote", inside.attrs, inside.content)];
            }
            case "code": {
                const text = String(token.text);
                const content = text ? [this.schema.text(text)] : [];
                if (!nodes.codeBlock) return [this.paragraph(content)];
                return [this.make("codeBlock", { language: token.lang || null }, content)];
            }
            case "hr":
                return nodes.horizontalRule ? [this.make("horizontalRule", null, [])] : [];
            case "html":
                return this.html(String(token.text));
            case "paragraph":
            case "text":
                if (HARD_SPACE.test(token.raw)) return [this.paragraph([])];
                return [this.paragraph(trim(this.inline(("tokens" in token && token.tokens) || [token])))];
            default:
                return [this.paragraph([this.schema.text(token.raw.trim() || " ")])];
        }
    }

    private quote({ tokens }: Tokens.Blockquote) {
        const [first, ...rest] = tokens;
        const said = first?.type === "paragraph" ? readCallout(first.raw) : null;
        const content = said
            ? [
                  ...(said.rest.trim() ? [this.paragraph(trim(this.words(said.rest.trim())))] : []),
                  ...this.blocks(rest),
              ]
            : this.blocks(tokens);
        return {
            attrs: said && { callout: said.callout },
            content: content.length ? content : [this.paragraph([])],
        };
    }

    /** A list that mixes boxes and plain items is several lists. */
    private list({ ordered, start, items }: Tokens.List): Node[] {
        const runs: { task: boolean; start: number; items: Tokens.ListItem[] }[] = [];
        items.forEach((item, index) => {
            const last = runs.at(-1);
            if (last?.task === item.task) last.items.push(item);
            else
                runs.push({
                    task: item.task,
                    start: (Number(start) || (ordered && start === 0 ? 0 : 1)) + index,
                    items: [item],
                });
        });
        return runs.flatMap(({ task, start, items }) =>
            this.listOf(
                task ? "taskList" : ordered ? "orderedList" : "bulletList",
                start,
                items.map((item) => ({ checked: Boolean(item.checked), content: this.blocks(item.tokens) })),
            ),
        );
    }

    private listOf(
        name: "taskList" | "orderedList" | "bulletList",
        start: number,
        items: { checked: boolean; content: Node[] }[],
    ): Node[] {
        if (!this.schema.nodes[name]) return items.flatMap(({ content }) => content);
        const task = name === "taskList";
        return [
            this.make(
                name,
                name === "orderedList" ? { start } : null,
                items.map(({ checked, content }) =>
                    this.make(
                        task ? "taskItem" : "listItem",
                        task ? { checked } : null,
                        content[0]?.type.name === "paragraph" ? content : [this.paragraph([]), ...content],
                    ),
                ),
            ),
        ];
    }

    private html(text: string): Node[] {
        const html = text.trim();
        if (LAYOUT.test(html)) return [];
        const read = readHtml(html, this.schema);
        if (read) return read;
        return [this.paragraph([this.schema.text(html.replace(/\s*\n\s*/g, " "))])];
    }

    /** The text of one paragraph, without its blocks. */
    words(text: string): Node[] {
        return this.inline(new Lexer(defaults).inlineTokens(text));
    }

    private inline(tokens: Token[], escapes = false): Node[] {
        const { schema } = this;
        const nodes: Node[] = [];
        const open: { tag: string; mark: string | null; attrs?: Record<string, unknown> }[] = [];
        const add = (...made: Node[]) => {
            for (let node of made) {
                for (const { mark, attrs } of open) if (mark) node = this.marked(node, mark, attrs);
                const last = nodes.at(-1);
                if (last?.isText && node.isText && last.sameMarkup(node))
                    nodes[nodes.length - 1] = schema.text(last.text! + node.text!, node.marks);
                else nodes.push(node);
            }
        };
        const text = (words: string) => {
            if (open.some(({ tag }) => tag === "sup")) words = digits(words, RAISED);
            if (open.some(({ tag }) => tag === "sub")) words = digits(words, LOWERED);
            if (words) add(schema.text(words));
        };
        const within = (children: Token[] | undefined, mark: string, attrs?: Record<string, unknown>) =>
            add(...this.inline(children ?? [], escapes).map((node) => this.marked(node, mark, attrs)));
        for (const token of tokens) {
            switch (token.type) {
                case "strong":
                    within(token.tokens, "bold");
                    break;
                case "em":
                    within(token.tokens, "italic");
                    break;
                case "del":
                    within(token.tokens, "strike");
                    break;
                case "codespan":
                    if (token.text) add(this.marked(schema.text(String(token.text)), "code"));
                    break;
                case "link":
                    within(token.tokens, "link", { href: decode(String(token.href)) });
                    break;
                case "image":
                    add(
                        ...this.image(
                            decode(String(token.href)),
                            decode(String(token.text)),
                            token.title && decode(String(token.title)),
                        ),
                    );
                    break;
                case "br":
                    add(this.lineBreak());
                    break;
                case "escape":
                    text((escapes ? ESCAPED : "") + String(token.text));
                    break;
                case "checkbox":
                    break;
                case "html": {
                    const raw = token.raw;
                    const [, closing, name] = /^<(\/?)([a-z][a-z\d]*)(?=[\s/>])/i.exec(raw) ?? [];
                    const tag = name?.toLowerCase() ?? "";
                    const at = open.findLastIndex((item) => item.tag === tag);
                    if (tag === "br") add(this.lineBreak());
                    else if (tag === "img" && attribute(raw, "src")) {
                        const width = Number.parseInt(attribute(raw, "width") ?? "", 10);
                        add(
                            ...this.image(
                                attribute(raw, "src")!,
                                attribute(raw, "alt") ?? "",
                                width ? `width ${width}` : null,
                            ),
                        );
                    } else if (closing && at >= 0) open.splice(at, 1);
                    else if (!closing && TAGS[tag]) open.push({ tag, mark: TAGS[tag]! });
                    else if (!closing && PLAIN_TAGS.includes(tag)) open.push({ tag, mark: null });
                    else if (!closing && tag === "a" && attribute(raw, "href"))
                        open.push({ tag, mark: "link", attrs: { href: attribute(raw, "href") } });
                    else if (!raw.startsWith("<!--")) text(raw);
                    break;
                }
                default:
                    if ("tokens" in token && token.tokens?.length) add(...this.inline(token.tokens, escapes));
                    else
                        text(
                            decode("text" in token ? String(token.text) : token.raw).replace(
                                /[ \t]*\n[ \t]*/g,
                                " ",
                            ),
                        );
            }
        }
        return nodes;
    }

    private lineBreak() {
        return this.schema.nodes.hardBreak ? this.make("hardBreak", null, []) : this.schema.text(" ");
    }

    private image(src: string, alt: string, title: string | null | undefined): Node[] {
        if (this.schema.nodes.image) {
            const width = readImageWidth(title);
            return [this.make("image", { src, alt, width, title: width ? null : title || null }, [])];
        }
        return alt ? [this.schema.text(alt)] : [];
    }

    private table({ header, rows, align }: Tokens.Table, said = ""): Node[] {
        const { nodes } = this.schema;
        if (!nodes.table)
            return [header, ...rows].map((row) =>
                this.paragraph(
                    trim(
                        row.flatMap(({ text }, index) => [
                            ...(index ? [this.schema.text(" · ")] : []),
                            ...this.words(text),
                        ]),
                    ),
                ),
            );
        const { widths, header: headed } = readTableSettings(said) ?? { widths: [], header: true };
        const cells = (row: Tokens.TableCell[], name: string) =>
            this.make(
                "tableRow",
                null,
                row.map(({ text }, column) =>
                    this.make(
                        name,
                        { align: align[column] ?? null, colwidth: widths[column] ? [widths[column]] : null },
                        this.cell(text),
                    ),
                ),
            );
        const bare = !headed && rows.length > 0 && header.every(({ text }) => !text.trim());
        return [
            this.make("table", null, [
                ...(bare ? [] : [cells(header, headed ? "tableHeader" : "tableCell")]),
                ...rows.map((row) => cells(row, "tableCell")),
            ]),
        ];
    }

    /** A cell's lines, as paragraphs and lists. */
    cell(source: string): Node[] {
        const lines: Node[][] = [[]];
        for (const node of this.inline(new Lexer(defaults).inlineTokens(source), true))
            if (node.type.name === "hardBreak") lines.push([]);
            else lines.at(-1)!.push(node);
        return this.lines(lines.map(readLine));
    }

    private line(content: Node[]) {
        const text = content.length === 1 && content[0]!.isText ? content[0]!.text! : null;
        return this.paragraph(text && HARD_SPACE.test(text) ? [] : trim(content).map(unescape));
    }

    private lines(lines: CellLine[]): Node[] {
        const made: Node[] = [];
        for (let at = 0; at < lines.length;) {
            const { item, content } = lines[at]!;
            if (!item) {
                made.push(this.line(content));
                at++;
                continue;
            }
            const items: { checked: boolean; content: Node[] }[] = [];
            while (lines[at]?.item && sameList(lines[at]!.item!, item)) {
                const line = lines[at++]!;
                const under: CellLine[] = [];
                while (lines[at]?.item && lines[at]!.item!.depth > item.depth) under.push(lines[at++]!);
                items.push({
                    checked: line.item!.checked ?? false,
                    content: [this.line(line.content), ...this.lines(under)],
                });
            }
            made.push(
                ...this.listOf(
                    item.checked !== null ? "taskList" : item.number !== null ? "orderedList" : "bulletList",
                    item.number ?? 1,
                    items,
                ),
            );
        }
        return made;
    }
}

type Item = { depth: number; number: number | null; checked: boolean | null };
type CellLine = { item: Item | null; content: Node[] };

const ITEM = /^( *)(?:[-*+]|(\d{1,9})[.)]) +(?:\[([ xX])\] +)?/;

function readLine(content: Node[]): CellLine {
    const [first, ...rest] = content;
    const [mark, indent, number, box] =
        (first?.isText && !first.marks.length && ITEM.exec(first.text!)) || [];
    if (mark === undefined) return { item: null, content };
    const left = first!.text!.slice(mark.length);
    return {
        item: {
            depth: Math.floor(indent!.length / 2),
            number: number === undefined ? null : Number(number),
            checked: box === undefined ? null : box !== " ",
        },
        content: [...(left ? [first!.type.schema.text(left)] : []), ...rest],
    };
}

const sameList = (a: Item, b: Item) =>
    a.depth === b.depth &&
    (a.number === null) === (b.number === null) &&
    (a.checked === null) === (b.checked === null);

const unescape = (node: Node) => {
    if (!node.isText || !node.text!.includes(ESCAPED)) return node;
    return node.type.schema.text(node.text!.replaceAll(ESCAPED, ""), node.marks);
};

/** The empty paragraphs some blank lines stand for. */
const emptyLines = (gap: string) =>
    /^\s*$/.test(gap) ? Math.max(0, Math.floor((gap.match(/\n/g)?.length ?? 0) / 2) - 1) : 0;

/** Without the spaces at either end, which Markdown doesn't keep. */
export function trim(nodes: Node[]): Node[] {
    let from = 0;
    let to = nodes.length;
    const cut = (node: Node, pattern: RegExp) => {
        const text = node.text!.replace(pattern, "");
        return text ? node.type.schema.text(text, node.marks) : null;
    };
    const left = [...nodes];
    for (; from < to && left[from]!.isText; from++) {
        const kept = cut(left[from]!, /^[ \t\n]+/);
        if (!kept) continue;
        left[from] = kept;
        break;
    }
    for (; to > from && left[to - 1]!.isText; to--) {
        const kept = cut(left[to - 1]!, /[ \t\n]+$/);
        if (!kept) continue;
        left[to - 1] = kept;
        break;
    }
    return left.slice(from, to);
}
