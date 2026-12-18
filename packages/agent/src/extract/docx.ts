import { picture } from "./image.js";
import { PICTURES_MAX, UnreadableFileError, type Extracted } from "./types.js";
import { child, childrenOf, descendants, markdownTable, relations, unpack, xmlOf, type Node } from "./xml.js";

const val = (node: Node | undefined) => node?.attributes.val;

const ROMAN: [number, string][] = [
    [1000, "m"],
    [900, "cm"],
    [500, "d"],
    [400, "cd"],
    [100, "c"],
    [90, "xc"],
    [50, "l"],
    [40, "xl"],
    [10, "x"],
    [9, "ix"],
    [5, "v"],
    [4, "iv"],
    [1, "i"],
];

function counted(count: number, format: string | undefined): string {
    if (/letter/i.test(format ?? "")) {
        const letter = String.fromCharCode(97 + ((count - 1) % 26)).repeat(Math.ceil(count / 26));
        return format === "upperLetter" ? letter.toUpperCase() : letter;
    }
    if (/roman/i.test(format ?? "")) {
        let left = count;
        let text = "";
        for (const [value, sign] of ROMAN) for (; left >= value; left -= value) text += sign;
        return format === "upperRoman" ? text.toUpperCase() : text;
    }
    return format === "decimalZero" ? String(count).padStart(2, "0") : String(count);
}

type Level = { format: string | undefined; text: string; start: number };
type Numbered = { list: string; level: number };

/** Word keeps the numbers of lists and articles apart from the text. */
function numbering(root: Node | undefined) {
    const top = child(root, "numbering");
    const shapes = new Map(
        childrenOf(top, "abstractNum").map((shape) => [
            shape.attributes.abstractNumId,
            childrenOf(shape, "lvl").map((level): Level => ({
                format: val(child(level, "numFmt")),
                text: val(child(level, "lvlText")) ?? "",
                start: Number(val(child(level, "start")) ?? 1),
            })),
        ]),
    );
    const lists = new Map(
        childrenOf(top, "num").map((own) => [own.attributes.numId!, val(child(own, "abstractNumId"))]),
    );
    const counts = new Map<string, number[]>();
    /** The label of the next item; `-` for a bullet, nothing for a list that shows none. */
    return ({ list, level }: Numbered): string => {
        const shape = lists.get(list);
        const levels = shape === undefined ? undefined : shapes.get(shape);
        const own = levels?.[level];
        if (!own || own.format === "none") return "";
        if (own.format === "bullet") return "-";
        const count = counts.get(shape!) ?? [];
        counts.set(shape!, count);
        for (let at = 0; at < level; at++) count[at] ??= levels![at]?.start ?? 1;
        count[level] = count[level] === undefined ? own.start : count[level] + 1;
        count.length = level + 1;
        return own.text
            .replace(/%(\d)/g, (_, at) => counted(count[at - 1] ?? 1, levels![at - 1]?.format))
            .trim();
    };
}

type Style = { heading: number | undefined; list: string | undefined; level: number | undefined };

function stylesOf(root: Node | undefined) {
    const all = new Map(
        childrenOf(child(root, "styles"), "style").map((style) => [style.attributes.styleId, style]),
    );
    const resolve = (id: string | undefined, depth = 0): Style => {
        const style = id === undefined ? undefined : all.get(id);
        if (!style || depth > 10) return { heading: undefined, list: undefined, level: undefined };
        const base = resolve(val(child(style, "basedOn")), depth + 1);
        const properties = child(style, "pPr");
        const outline = val(child(properties, "outlineLvl"));
        const named = /^(?:heading|titre)\s*(\d)$/i.exec(val(child(style, "name")) ?? "")?.[1];
        const own = child(properties, "numPr");
        return {
            heading: outline !== undefined ? Number(outline) : named ? Number(named) - 1 : base.heading,
            list: val(child(own, "numId")) ?? base.list,
            level: own ? Number(val(child(own, "ilvl")) ?? base.level ?? 0) : base.level,
        };
    };
    return resolve;
}

function textOf(node: Node): string {
    switch (node.name) {
        case "t":
            return node.text;
        case "tab":
            return " ";
        case "br":
        case "cr":
            return "\n";
        case "noBreakHyphen":
            return "-";
        // Deleted text, field codes, and the second copy Word keeps of a shape.
        case "del":
        case "moveFrom":
        case "instrText":
        case "Fallback":
        case "pPr":
        case "rPr":
            return "";
        default:
            return node.children.map(textOf).join("");
    }
}

export async function docx(bytes: Uint8Array): Promise<Extracted> {
    const parts = unpack(bytes, (name) =>
        /^word\/(?:[^/]+\.xml|_rels\/document\.xml\.rels|media\/.*)$/.test(name),
    );
    const body = child(child(xmlOf(parts, "word/document.xml"), "document"), "body");
    if (!body) throw new UnreadableFileError("there is no text in this Word file");
    const styleOf = stylesOf(xmlOf(parts, "word/styles.xml"));
    const label = numbering(xmlOf(parts, "word/numbering.xml"));

    function paragraph(node: Node, inTable: boolean): string {
        const properties = child(node, "pPr");
        const style = styleOf(val(child(properties, "pStyle")));
        const own = child(properties, "numPr");
        const list = val(child(own, "numId")) ?? style.list;
        const level = Number(val(child(own, "ilvl")) ?? style.level ?? 0);
        const text = textOf(node)
            .replace(/[ \t]+/g, " ")
            .trim();
        if (!text) return "";
        const mark = list && list !== "0" ? label({ list, level }) : "";
        const outline = val(child(properties, "outlineLvl"));
        const heading = outline === undefined ? style.heading : Number(outline);
        const line = mark ? `${mark} ${text}` : text;
        if (inTable) return line;
        if (heading !== undefined && heading < 9)
            return `${"#".repeat(Math.min(heading + 1, 6))} ${line.replace(/\n/g, " ")}`;
        return /^(?:-|\d+[.)])$/.test(mark) ? `${"    ".repeat(level)}${line.replace(/\n/g, " ")}` : line;
    }

    function table(node: Node): string {
        const rows = [...descendantsOutside(node, "tr", "tbl")].map((row) =>
            [...descendantsOutside(row, "tc", "tbl")].flatMap((cell) => {
                const properties = child(cell, "tcPr");
                const merged = child(properties, "vMerge");
                const span = Math.min(Number(val(child(properties, "gridSpan")) ?? 1) || 1, 60);
                const text = merged && val(merged) !== "restart" ? "" : blocks(cell, true).join("\n");
                return [text, ...Array.from({ length: span - 1 }, () => "")];
            }),
        );
        const filled = rows.filter((row) => row.some(Boolean));
        if (!filled.length) return "";
        // A frame around text, not a table.
        if (filled.every((row) => row.filter(Boolean).length <= 1 && row.length === 1))
            return filled.map(([text]) => text).join("\n\n");
        return markdownTable(filled);
    }

    /** Everything under it that holds text, in order, whatever wraps it. */
    function blocks(node: Node, inTable = false): string[] {
        return node.children.flatMap((own) => {
            if (own.name === "p") return [paragraph(own, inTable)].filter(Boolean);
            if (own.name === "tbl")
                return inTable
                    ? [...descendants(own, "tr")].map((row) =>
                          childrenOf(row, "tc")
                              .map((cell) => blocks(cell, true).join(" "))
                              .join(" ; "),
                      )
                    : [table(own)].filter(Boolean);
            return own.name === "del" || own.name === "moveFrom" ? [] : blocks(own, inTable);
        });
    }

    const made = blocks(body);
    const isItem = (text: string) => /^\s*(?:-|\d+[.)]) /.test(text);
    const text = made
        .map((block, at) => (at ? (isItem(block) && isItem(made[at - 1]!) ? "\n" : "\n\n") : "") + block)
        .join("");
    const targets = relations(parts, "word", "document.xml");
    const pictures = [
        ...new Set(
            [...descendants(body, "blip")].flatMap(
                ({ attributes }) => targets.get(attributes.embed ?? "") ?? [],
            ),
        ),
    ].filter((name) => parts[name] && /\.(?:png|jpe?g|webp)$/i.test(name));
    // Scans pasted in a Word file: the pictures are the document.
    if (text.length < 300 && pictures.length) {
        const images = await Promise.all(
            pictures.slice(0, PICTURES_MAX).map((name) => picture(parts[name]!)),
        );
        return {
            pieces: [
                ...(text ? [{ page: null, text, image: null }] : []),
                ...images.map((image, at) => ({ page: at + 1, text: "", image })),
            ],
            leftOut: [{ what: "pictures", count: pictures.length - images.length }],
        };
    }
    const notes = [...descendants(xmlOf(parts, "word/footnotes.xml"), "footnote")]
        .filter(({ attributes }) => !attributes.type)
        .map((note) => textOf(note).trim())
        .filter(Boolean);
    return {
        pieces: [{ page: null, text: [text, ...notes.map((note) => `- ${note}`)].join("\n\n"), image: null }],
        leftOut: [{ what: "pictures", count: pictures.length }],
    };
}

/** Those under a node, not looking inside `stop`. */
function* descendantsOutside(node: Node, name: string, stop: string): Generator<Node> {
    for (const own of node.children) {
        if (own.name === name) yield own;
        else if (own.name !== stop) yield* descendantsOutside(own, name, stop);
    }
}
