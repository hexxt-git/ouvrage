import type { JSONContent } from "@tiptap/react";
import { markdownReader } from "@/components/common/rich-text/content";
import { i18n } from "@/i18n";
import { diffLines, type DiffRow } from "./diff";

type LineKind =
    | "h1"
    | "h2"
    | "h3"
    | "h4"
    | "p"
    | "quote"
    | "code"
    | "image"
    | "bullet"
    | "number"
    | "check"
    | "row"
    | "head"
    | "rule";

/** One line of a document as it is read: a paragraph, a list item, a table's row. */
export type Line = {
    kind: LineKind;
    text: string;
    /** How far in a list it is. */
    depth: number;
    /** A numbered item's figure. */
    figure?: number;
    checked?: boolean;
    /** A row's cells; `text` joins them. */
    cells?: string[];
    /** Where an image is; `text` is its caption. */
    src?: string;
};

function textIn(node: JSONContent): string {
    if (node.type === "text") return node.text ?? "";
    if (node.type === "hardBreak") return "\n";
    if (node.type === "image") return `[${node.attrs?.alt || i18n.t("editor.image.unnamed")}]`;
    return (node.content ?? []).map(textIn).join("");
}

/** A cell as it is read, line by line. */
const cellText = (cell: JSONContent): string =>
    (cell.content ?? [])
        .flatMap((node) => (node.type === "paragraph" ? [textIn(node)] : linesIn(node).map(markedText)))
        .join("\n");

const markedText = ({ kind, text, depth, figure, checked }: Line) => {
    const marker = kind === "number" ? `${figure}. ` : kind === "check" ? `[${checked ? "x" : " "}] ` : "- ";
    return "  ".repeat(depth) + marker + text;
};

function linesIn(node: JSONContent, depth = 0, quoted = false): Line[] {
    const children = node.content ?? [];
    switch (node.type) {
        case "heading":
            return [{ kind: `h${node.attrs?.level}` as LineKind, text: textIn(node), depth }];
        case "horizontalRule":
            return [{ kind: "rule", text: "", depth }];
        case "blockquote":
            return children.flatMap((child) => linesIn(child, depth, true));
        case "table":
            return children.map((row) => {
                const cells = (row.content ?? []).map(cellText);
                const head = row.content?.[0]?.type === "tableHeader";
                return { kind: head ? "head" : "row", text: cells.join(" | "), cells, depth };
            });
        case "bulletList":
        case "orderedList":
        case "taskList":
            return children.flatMap((item, index) => {
                const [first, ...rest] = item.content ?? [];
                const line: Line = {
                    kind:
                        node.type === "taskList"
                            ? "check"
                            : node.type === "orderedList"
                              ? "number"
                              : "bullet",
                    text: first ? textIn(first) : "",
                    depth,
                    figure: (node.attrs?.start ?? 1) + index,
                    checked: Boolean(item.attrs?.checked),
                };
                return [line, ...rest.flatMap((child) => linesIn(child, depth + 1, quoted))];
            });
        case "codeBlock":
            return textIn(node)
                .split("\n")
                .map((text) => ({ kind: "code", text, depth }));
        case "doc":
            return children.flatMap((child) => linesIn(child, depth, quoted));
        default: {
            const [first, ...others] = children;
            if (first?.type === "image" && !others.length)
                return [{ kind: "image", text: first.attrs?.alt ?? "", src: first.attrs?.src, depth }];
            const text = textIn(node);
            return text.trim() ? [{ kind: quoted ? "quote" : "p", text, depth }] : [];
        }
    }
}

const linesOf = (markdown: string) => linesIn(markdownReader.parse(markdown));

/** What changed between two texts, line by line; with no text before, nothing counts as changed. */
export function compare(before: string | null, after: string): DiffRow<Line>[] {
    const lines = linesOf(after);
    if (before === null) return lines.map((line) => ({ type: "same", before: line, after: line }));
    return diffLines(
        linesOf(before),
        lines,
        (a, b) =>
            a.kind === b.kind &&
            a.cells?.length === b.cells?.length &&
            a.checked === b.checked &&
            a.src === b.src,
    );
}
