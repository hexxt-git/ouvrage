import { DOMParser as NodeParser, Fragment, Slice, type Node, type Schema } from "@tiptap/pm/model";
import { Plugin, type EditorState } from "@tiptap/pm/state";
import { Extension, type Editor } from "@tiptap/react";
import { markdownOf } from "./document-markdown";
import { cleanHtml } from "./read-html";

const children = (node: { childCount: number; child: (at: number) => Node }): Node[] =>
    Array.from({ length: node.childCount }, (_, at) => node.child(at));

/** Something only Markdown would say, at the start of a line or around words. */
const SIGNS = [
    /^#{1,6} \S/m,
    /^\s*(?:[-*+]|\d+[.)]) +\S/m,
    /^> ?\S/m,
    /^(?:```|~~~)/m,
    /^\|?.*\|.*\n\s*\|?\s*:?-{2,}/m,
    /^(?:-{3,}|\*{3,})$/m,
    /\*\*\S[^\n]*?\*\*|~~\S[^\n]*?~~|`[^`\n]+`/,
    /\[[^\]\n]+\]\([^)\s]+\)/,
];
const looksLikeMarkdown = (text: string) => SIGNS.some((sign) => sign.test(text));

/** Cells copied as text: two lines or more, or at least a tab, with as many tabs in each. */
function readCells(text: string): string[][] | null {
    const lines = text.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
    const rows = lines.map((line) => line.split("\t"));
    return rows[0]!.length > 1 && rows.every(({ length }) => length === rows[0]!.length) ? rows : null;
}

function tableOf(schema: Schema, rows: string[][]): Node[] {
    const body = document.createElement("div");
    const table = body.appendChild(document.createElement("table"));
    for (const cells of rows) {
        const row = table.insertRow();
        for (const cell of cells) row.insertCell().textContent = cell.trim();
    }
    cleanHtml(body);
    return children(NodeParser.fromSchema(schema).parse(body));
}

const inCell = ({ selection: { $from } }: EditorState) =>
    Array.from({ length: $from.depth }, (_, at) => $from.node(at + 1)).some(
        ({ type }) => type.spec.tableRole === "table",
    );

/** What a cell can hold of some blocks: their lines and lists. */
const forCell = (blocks: Node[]): Node[] =>
    blocks.flatMap((node): Node[] => {
        const { paragraph, hardBreak } = node.type.schema.nodes;
        if (node.type.name === "codeBlock") return linesOf(node.type.schema, node.textContent);
        if (node.isTextblock) {
            const lines: Node[][] = [[]];
            for (const part of children(node)) {
                if (part.type === hardBreak) lines.push([]);
                else lines.at(-1)!.push(part);
            }
            return lines.map((line) => paragraph!.create(null, line));
        }
        if (/List$/.test(node.type.name)) return [node];
        return forCell(children(node));
    });

/** Blocks to paste: what stands first and last goes on with the line it is pasted in, when it is a line. */
function sliceOf(blocks: Node[]): Slice {
    const open = (node: Node | undefined) => (node?.type.name === "paragraph" ? 1 : 0);
    return new Slice(Fragment.from(blocks), open(blocks[0]), open(blocks.at(-1)));
}

function linesOf(schema: Schema, text: string): Node[] {
    return text
        .replace(/\r\n?/g, "\n")
        .split(/\n+/)
        .map((line) => schema.nodes.paragraph!.create(null, line ? schema.text(line) : null));
}

/** Copied from an editor of code: its HTML only holds colours, and the text says more. */
const isCode = (html: string) =>
    /vscode-editor-data|monaco|data-vscode|jetbrains/i.test(html) ||
    !/<(?:h[1-6]|ul|ol|li|table|b|strong|i|em|a|blockquote|img|p|code|s|del|hr)[\s>]/i.test(html);

/** The Markdown of what is copied: for other programs, and for whoever pastes it as text. */
function copiedText(editor: Editor, slice: Slice): string {
    const { content } = slice;
    const lines = (nodes: Node[]): Node[] =>
        nodes.flatMap((node) => (node.isTextblock ? [node] : lines(children(node))));
    const blocks = children(content);
    const [only, ...more] = blocks;
    if (only && !more.length) {
        const text = lines([only]);
        // A few words out of one line are only words.
        const plain =
            text.length === 1 && children(text[0]!).every((part) => part.isText && !part.marks.length);
        if (plain && (slice.openStart > 0 || only.type.name === "codeBlock")) return text[0]!.textContent;
    }
    const manager = markdownOf(editor);
    if (blocks.every((node) => node.isBlock && node.type.validContent(node.content))) {
        const rows = blocks.filter((node) => node.type.name === "tableRow");
        const cells = blocks.filter(
            (node) => node.type.spec.tableRole === "cell" || node.type.spec.tableRole === "header_cell",
        );
        const { table, tableRow, bulletList, taskList } = editor.schema.nodes;
        const kept = rows.length
            ? [table!.create(null, rows)]
            : cells.length
              ? [table!.create(null, tableRow!.create(null, cells))]
              : blocks[0]?.type.name === "listItem"
                ? [bulletList!.create(null, blocks)]
                : blocks[0]?.type.name === "taskItem"
                  ? [taskList!.create(null, blocks)]
                  : blocks;
        return kept.map((node) => manager.block(node)).join("\n\n");
    }
    return content.textBetween(0, content.size, "\n\n", "\n");
}

/**
 * What is pasted: text that is Markdown comes in as what it says, cells as a table, and pages from other programs
 * without what those put in them. What is copied is rich text and Markdown both.
 */
export const Clipboard = Extension.create({
    name: "clipboard",
    addProseMirrorPlugins() {
        const { editor } = this;
        const { schema } = editor;
        let asText = false;
        const read = (text: string): Slice => {
            const cells = schema.nodes.table && readCells(text);
            if (cells) return sliceOf(tableOf(schema, cells));
            if (!looksLikeMarkdown(text)) return sliceOf(linesOf(schema, text));
            return sliceOf(children(markdownOf(editor).read(text)));
        };
        return [
            new Plugin({
                props: {
                    handlePaste(view, event) {
                        const data = event.clipboardData;
                        if (!data) return false;
                        const { $from } = view.state.selection;
                        const text = data.getData("text/plain");
                        const html = data.getData("text/html");
                        if ($from.parent.type.spec.code) {
                            if (text)
                                view.dispatch(
                                    view.state.tr.insertText(text.replace(/\r\n?/g, "\n")).scrollIntoView(),
                                );
                            return Boolean(text);
                        }
                        if (asText || !html) return false;
                        if (/data-pm-slice/.test(html) || !isCode(html) || !text.trim()) return false;
                        view.dispatch(view.state.tr.replaceSelection(read(text)).scrollIntoView());
                        return true;
                    },
                    handleKeyDown(_view, { key, shiftKey }) {
                        if (key.toLowerCase() === "v") asText = shiftKey;
                        return false;
                    },
                    clipboardTextParser: (text, _context, plain) =>
                        plain ? sliceOf(linesOf(schema, text)) : read(text),
                    transformPasted(slice, view) {
                        const blocks = children(slice.content);
                        const held = blocks.every(
                            ({ type }) => type.name === "paragraph" || !type.isBlock || type.spec.tableRole,
                        );
                        if (held || !inCell(view.state)) return slice;
                        return sliceOf(forCell(blocks));
                    },
                    transformPastedHTML(html) {
                        if (/data-pm-slice/.test(html)) return html;
                        const { body } = new DOMParser().parseFromString(html, "text/html");
                        cleanHtml(body);
                        return body.innerHTML;
                    },
                    clipboardTextSerializer: (slice) => copiedText(editor, slice),
                },
            }),
        ];
    },
});
