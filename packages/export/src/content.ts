import { decodeHTMLStrict } from "entities";
import { Lexer, Marked, type Token, type Tokens } from "marked";
import { readCallout, readImageWidth, readTableSettings, type Callout } from "@ouvrage/shared";
import { clean, oneLine, TAG_MARK, webAddress } from "./text.js";

export type Span = {
    text: string;
    bold?: boolean;
    italic?: boolean;
    strike?: boolean;
    code?: boolean;
    href?: string;
    /** It stands for an image, and the text is its caption. Only until the text is cut into blocks. */
    image?: Image;
};

type Image = { address: string; width: number | null };

/** Text with its marks. A line break inside it is a "\n" in a span. */
export type Inline = Span[];
export type Level = 1 | 2 | 3 | 4;
type Align = "left" | "center" | "right";

export type Block =
    | { type: "heading"; level: Level; text: Inline }
    | { type: "paragraph"; text: Inline }
    | { type: "list"; ordered: boolean; start: number; items: ListItem[] }
    | { type: "quote"; callout: Callout | null; blocks: Block[] }
    | { type: "code"; text: string }
    | { type: "image"; image: Image; caption: string }
    | {
          type: "table";
          align: Align[];
          /** In the editor's pixels; null shares what the others leave. Empty when no column has one. */
          widths: (number | null)[];
          header: Cell[] | null;
          rows: Cell[][];
      }
    | { type: "rule" };

/** Paragraphs, lists and images. */
export type Cell = Block[];

/** `checked` is null in a list without boxes. */
export type ListItem = { checked: boolean | null; blocks: Block[] };

export type Content = {
    /** The document's first heading, when it says something else than its title. */
    subtitle: string | null;
    blocks: Block[];
    /** Headings written with numbers of their own ("1. Purpose"), which must not be numbered again. */
    numbered: boolean;
};

const markdown = new Marked({ gfm: true });

const TAG = /^(?:person|project|document|knowledge):/;
const isTag = (href: string) => TAG.test(href);

const OWN_NUMBER =
    /^(?:(?:article|art\.|section|chapitre|chapter|annexe|annex|appendix|partie|part|titre)\s+(?:\d+|[ivxlc]+|[a-z])\b|\d{1,2}(?:\.\d{1,2})*(?:[.)]|\s)|[ivxlc]+[.)]\s|[a-z][.)]\s)/i;

export const plainText = (text: Inline) => text.map((span) => span.text).join("");

type Marks = Omit<Span, "text">;

/** HTML the editor may leave behind: line breaks count, marks are dropped, anything else is text someone typed. */
function html(text: string): string {
    if (/^<br\s*\/?>$/i.test(text.trim())) return "\n";
    if (/^<!--[\s\S]*-->$/.test(text.trim())) return "";
    return text
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/?(?:u|b|i|s|em|strong|del|ins|sub|sup|mark|span|p|div)(?:\s[^>]*)?>/gi, "");
}

const TAGS: Record<string, Marks> = {
    strong: { bold: true },
    b: { bold: true },
    em: { italic: true },
    i: { italic: true },
    del: { strike: true },
    s: { strike: true },
};

/** Stands before a character that was escaped, where one at the start of a cell's line would mean something. */
const ESCAPED = "\ue000";

function inline(tokens: Token[] | undefined, outer: Marks = {}, escapes = false): Inline {
    const open: string[] = [];
    return (tokens ?? []).flatMap((token): Inline => {
        const [, closing, tag] = (token.type === "html" && /^<(\/?)(\w+)>$/.exec(token.raw)) || [];
        if (tag && TAGS[tag]) {
            if (!closing) open.push(tag);
            else if (open.includes(tag)) open.splice(open.lastIndexOf(tag), 1);
            return [];
        }
        const marks: Marks = Object.assign({}, outer, ...open.map((name) => TAGS[name]));
        switch (token.type) {
            case "strong":
                return inline(token.tokens, { ...marks, bold: true }, escapes);
            case "em":
                return inline(token.tokens, { ...marks, italic: true }, escapes);
            case "del":
                return inline(token.tokens, { ...marks, strike: true }, escapes);
            case "codespan":
                return [{ ...marks, text: clean(token.text), code: true }];
            case "br":
                return [{ ...marks, text: "\n" }];
            case "escape":
                return [{ ...marks, text: (escapes ? ESCAPED : "") + clean(token.text) }];
            case "html":
                return [{ ...marks, text: clean(html(token.text)) }];
            case "image":
                return [
                    {
                        text: oneLine(decodeHTMLStrict(token.text)),
                        image: { address: token.href, width: readImageWidth(token.title) },
                    },
                ];
            case "checkbox":
                return [];
            case "link": {
                if (isTag(token.href)) {
                    const [first, ...rest] = inline(token.tokens, { ...marks, bold: true }, escapes);
                    return first ? [{ ...first, text: first.text.replace(TAG_MARK, "") }, ...rest] : [];
                }
                const href = webAddress(token.href);
                return inline(token.tokens, href ? { ...marks, href } : marks, escapes);
            }
            default:
                if ("tokens" in token && token.tokens) return inline(token.tokens, marks, escapes);
                return [
                    {
                        ...marks,
                        text: clean(decodeHTMLStrict("text" in token ? token.text : token.raw)).replace(
                            /\s*\n\s*/g,
                            " ",
                        ),
                    },
                ];
        }
    });
}

/** Drops empty spans, and the spaces and breaks at either end. */
function trim(text: Inline): Inline {
    const spans = text.filter((span) => span.text !== "").map((span) => ({ ...span }));
    while (spans.length && !spans[0]!.code && !(spans[0]!.text = spans[0]!.text.trimStart())) spans.shift();
    while (spans.length && !spans.at(-1)!.code && !(spans.at(-1)!.text = spans.at(-1)!.text.trimEnd()))
        spans.pop();
    return spans;
}

/** An image stands by itself, between the text before it and the text after it. */
function paragraph(text: Inline): Block[] {
    const found: Block[] = [];
    let line: Inline = [];
    const end = () => {
        const trimmed = trim(line);
        if (trimmed.length) found.push({ type: "paragraph", text: trimmed });
        line = [];
    };
    for (const { image, ...span } of text) {
        if (!image) {
            line.push(span);
            continue;
        }
        end();
        found.push({ type: "image", image, caption: span.text });
    }
    end();
    return found;
}

function blocks(tokens: Token[]): Block[] {
    return tokens.flatMap((token, at): Block[] => {
        switch (token.type) {
            case "space":
            case "def":
            case "checkbox":
                return [];
            case "heading": {
                const text = trim(inline(token.tokens)).map(({ image: _, ...span }) => ({
                    ...span,
                    text: span.text.replace(/\n/g, " "),
                }));
                return text.length
                    ? [{ type: "heading", level: Math.min(token.depth, 4) as Level, text }]
                    : [];
            }
            case "list": {
                const { ordered, start, items } = token as Tokens.List;
                return [
                    {
                        type: "list",
                        ordered,
                        start: start === "" ? 1 : start,
                        items: items.map((item) => ({
                            checked: item.task ? Boolean(item.checked) : null,
                            blocks: blocks(item.tokens),
                        })),
                    },
                ];
            }
            case "blockquote": {
                const [first, ...rest] = token.tokens ?? [];
                const said = first?.type === "paragraph" ? readCallout(first.raw) : null;
                const inside = said
                    ? [
                          ...paragraph(inline(new Lexer(markdown.defaults).inlineTokens(said.rest.trim()))),
                          ...blocks(rest),
                      ]
                    : blocks(token.tokens ?? []);
                return inside.length || said
                    ? [{ type: "quote", callout: said?.callout ?? null, blocks: inside }]
                    : [];
            }
            case "code":
                return [{ type: "code", text: clean(token.text).replace(/\t/g, "    ") }];
            case "table":
                return [table(token as Tokens.Table, tokens[at - 1]?.raw ?? "")];
            case "hr":
                return [{ type: "rule" }];
            case "html":
                return paragraph([{ text: clean(html(token.text)).trim() }]);
            default:
                return paragraph("tokens" in token && token.tokens ? inline(token.tokens) : inline([token]));
        }
    });
}

const FIGURE = /^[-+−±~≈<>≤≥]?\s?\d[\d\s\u00a0\u202f.,]*\s?(?:%|‰|DA|DZD|€|\$|[kMG]?DA|j|h)?$/;

const ITEM = /^( *)(?:[-*+]|(\d{1,9})[.)]) +(?:\[([ xX])\] +)?/;

type CellLine = {
    text: Inline;
    item: { depth: number; start: number | null; checked: boolean | null } | null;
};

/** A cell's lines: one that starts like a list's item is one. */
function cell({ text }: Tokens.TableCell): Cell {
    const lines: Inline[] = [[]];
    for (const span of inline(new Lexer(markdown.defaults).inlineTokens(text), {}, true))
        span.text.split("\n").forEach((part, at) => {
            if (at) lines.push([]);
            if (part || span.image) lines.at(-1)!.push({ ...span, text: part });
        });
    const read = lines.map((line): CellLine => {
        const [first, ...rest] = line;
        const plain = first && !first.bold && !first.italic && !first.code && !first.href && !first.image;
        const [mark, indent, number, box] = (plain && ITEM.exec(first.text)) || [];
        const unescaped = (spans: Inline) =>
            spans.map((span) => ({ ...span, text: span.text.replaceAll(ESCAPED, "") }));
        if (mark === undefined) return { text: unescaped(line), item: null };
        return {
            text: unescaped([{ ...first!, text: first!.text.slice(mark.length) }, ...rest]),
            item: {
                depth: Math.floor(indent!.length / 2),
                start: number === undefined ? null : Number(number),
                checked: box === undefined ? null : box !== " ",
            },
        };
    });
    return cellBlocks(read);
}

function cellBlocks(lines: CellLine[]): Cell {
    const found: Cell = [];
    for (let at = 0; at < lines.length;) {
        const { text, item } = lines[at]!;
        if (!item) {
            const line = paragraph(text);
            // Between two lines, a blank one is a space somebody left.
            found.push(
                ...(line.length || !found.length || at === lines.length - 1
                    ? line
                    : [{ type: "paragraph" as const, text: [] }]),
            );
            at++;
            continue;
        }
        const items: ListItem[] = [];
        for (
            let next = lines[at];
            next?.item?.depth === item.depth && (next.item.start === null) === (item.start === null);
            next = lines[at]
        ) {
            const under: CellLine[] = [];
            at++;
            while (lines[at]?.item && lines[at]!.item!.depth > item.depth) under.push(lines[at++]!);
            items.push({
                checked: next.item.checked,
                blocks: [...paragraph(next.text), ...cellBlocks(under)],
            });
        }
        found.push({ type: "list", ordered: item.start !== null, start: item.start ?? 1, items });
    }
    return found;
}

/** The words of a cell, on one line. */
export const cellText = (blocks: Cell): string =>
    blocks
        .map((block) => {
            if (block.type === "paragraph") return plainText(block.text);
            if (block.type === "list") return block.items.map((item) => cellText(item.blocks)).join(" ");
            return block.type === "image" ? block.caption : "";
        })
        .join(" ");

function table({ header, rows, align }: Tokens.Table, above: string): Block {
    const settings = readTableSettings(above);
    const headed = (settings?.header ?? true) || !rows.length || header.some(({ text }) => text.trim());
    const body = rows.map((row) => header.map((_, column) => (row[column] ? cell(row[column]) : [])));
    return {
        type: "table",
        header: headed ? header.map(cell) : null,
        widths: settings?.widths.length === header.length ? settings.widths : [],
        rows: body,
        align: align.map((asked, column) => {
            if (asked) return asked;
            const written = body.map((row) => cellText(row[column]!)).filter(Boolean);
            return written.length > 0 && written.every((text) => FIGURE.test(text)) ? "right" : "left";
        }),
    };
}

const sameText = (a: string, b: string) => oneLine(a).toLocaleLowerCase() === oneLine(b).toLocaleLowerCase();

/** Sections start at level 1 whatever the Markdown starts at: its only `#` is usually the title. */
function raise(all: Block[]): Block[] {
    const top = Math.min(...all.map((block) => (block.type === "heading" ? block.level : 3)));
    return all.map((block) =>
        block.type === "heading" ? { ...block, level: (block.level - top + 1) as Level } : block,
    );
}

export type Heading = Extract<Block, { type: "heading" }>;

/** Every heading, in the order of the text, those inside quotes and lists too. */
export const headingsOf = (all: Block[]): Heading[] =>
    all.flatMap((block) => {
        if (block.type === "heading") return [block];
        if (block.type === "quote") return headingsOf(block.blocks);
        return block.type === "list" ? block.items.flatMap((item) => headingsOf(item.blocks)) : [];
    });

export function readContent(source: string, title: string): Content {
    const all = blocks(markdown.lexer(source));
    const [first] = all;
    const hasTitle = first?.type === "heading" && first.level === 1;
    const written = hasTitle ? plainText(first.text) : title;
    const body = raise(hasTitle ? all.slice(1) : all);
    return {
        subtitle: sameText(written, title) ? null : oneLine(written),
        blocks: body,
        numbered: body.some((block) => block.type === "heading" && OWN_NUMBER.test(plainText(block.text))),
    };
}
