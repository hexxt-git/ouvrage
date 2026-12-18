import type { Node, Schema } from "@tiptap/pm/model";
import { Markdown, MarkdownManager } from "@tiptap/markdown";
import type { CommandProps, Content, JSONContent, SetContentOptions } from "@tiptap/react";
import { MarkdownReader, type Group } from "./read-markdown";
import { isEmptyLine, markerOf, MarkdownWriter } from "./write-markdown";

type Original = Group & {
    before: Original | null;
    /** What its text ends with, after the last block. */
    ending: string;
};

const CLOSED_FENCE = /^ {0,3}(`{3,}|~{3,})[^\n]*\n(?:[\s\S]*\n)? {0,3}\1[`~]*\s*$/;

/** Whether a block can be put elsewhere as it was written. */
function movable({ nodes, source }: Group) {
    if (!nodes.length) return false;
    if (/^ {0,3}(?:`{3}|~{3})/.test(source)) return CLOSED_FENCE.test(source);
    return !/^\s*<(?:!|script|pre|style|textarea)/i.test(source) || nodes[0]!.type.name === "table";
}

/**
 * Reads and writes a text in our own way (see `markdown.ts` in shared). Blocks nobody touched are written as they were
 * read, so an edit changes the lines it is about and no other.
 */
export class DocumentMarkdown extends MarkdownManager {
    private readonly reader: MarkdownReader;
    private readonly writer: MarkdownWriter;
    /** How the block came into the text, for as long as ProseMirror keeps it. */
    private readonly originals = new WeakMap<Node, { group: Original; at: number }>();
    private readonly texts = new WeakMap<Node, { nodes: Node[]; markdown: string }>();

    constructor(private readonly schema: Schema) {
        super({ extensions: [] });
        this.reader = new MarkdownReader(schema);
        this.writer = new MarkdownWriter(this.reader);
    }

    /** A document that remembers how it was written. */
    read(markdown: string): Node {
        const { groups, defined } = this.reader.read(markdown);
        const content: Node[] = [];
        let before: Original | null = null;
        const ending = /\n\s*$/.exec(markdown) ? "\n" : "";
        for (const group of groups) {
            for (let at = 0; at < group.empty; at++) content.push(this.schema.nodes.paragraph!.create());
            content.push(...group.nodes);
            const original: Original = { ...group, before, ending };
            before = original;
            if (!defined && movable(group))
                group.nodes.forEach((node, at) => this.originals.set(node, { group: original, at }));
        }
        const doc = this.documentOf(content);
        const nodes = withoutEnd(children(doc));
        if (nodes[0]) this.texts.set(nodes[0], { nodes, markdown: markdown.replace(/\r\n?/g, "\n") });
        return doc;
    }

    private documentOf(content: Node[]): Node {
        const { topNodeType: top, nodes } = this.schema;
        if (top.contentMatch.matchType(nodes.paragraph!)?.matchType(nodes.paragraph!))
            return top.create(null, content.length ? content : nodes.paragraph!.create());
        return top.create(null, nodes.paragraph!.create(null, joined(content, this.schema)));
    }

    /** Some blocks, the way they were written where they are still the same. */
    write(nodes: Node[]): string {
        const kept = withoutEnd(nodes);
        const text = kept[0] && this.texts.get(kept[0]);
        if (text?.nodes.length === kept.length && text.nodes.every((node, at) => node === kept[at]))
            return text.markdown;
        let written = "";
        let last: Original | null = null;
        let marker: string | null = null;
        let empty = 0;
        let ending: string | undefined;
        for (let at = 0; at < kept.length;) {
            const node = kept[at]!;
            if (isEmptyLine(node)) {
                // An image on its way isn't a line somebody left empty.
                if (written && !node.childCount) empty++;
                at++;
                continue;
            }
            const known = this.originals.get(node);
            const group = known?.group;
            ending ??= group?.ending;
            const whole =
                group !== undefined &&
                known!.at === 0 &&
                group.nodes.every((part, index) => kept[at + index] === part) &&
                (marker === null || markerOf(group.source, node) !== marker);
            const source: string = whole ? group.source : this.writer.block(node, marker);
            const asBefore = whole && group.before === last && group.empty === empty;
            if (asBefore) written += group.gap;
            else if (written) written += "\n\n".repeat(1 + empty);
            written += source;
            at += whole ? group.nodes.length : 1;
            marker = markerOf(source, whole ? group.nodes.at(-1)! : node);
            last = whole ? group : null;
            empty = 0;
        }
        return written + (ending ?? "");
    }

    /** One block, written the one way there is: two that read the same are written the same. */
    block = (node: Node) => this.writer.block(node);

    /** A text in the one way there is of writing it, to set against another. */
    tidy = (markdown: string): string => {
        const { groups } = this.reader.read(markdown);
        return this.writer.blocks(
            groups.flatMap(({ nodes, empty }) => [
                ...Array.from({ length: empty }, () => this.schema.nodes.paragraph!.create()),
                ...nodes,
            ]),
        );
    };

    override parse(markdown: string): JSONContent {
        return this.read(markdown).toJSON() as JSONContent;
    }

    override serialize(content: JSONContent): string {
        return this.write(children(this.schema.nodeFromJSON(content)));
    }
}

const children = (node: Node): Node[] => Array.from({ length: node.childCount }, (_, at) => node.child(at));

/** An editor keeps an empty line under the text to write in; it isn't a part of it. */
function withoutEnd(nodes: Node[]) {
    let end = nodes.length;
    while (end > 0 && isEmptyLine(nodes[end - 1]!)) end--;
    return nodes.slice(0, end);
}

/** The words of several blocks on one line. */
function joined(content: Node[], schema: Schema): Node[] {
    const line: Node[] = [];
    const walk = (node: Node) => {
        if (!node.isTextblock) return void children(node).forEach(walk);
        if (line.length && node.childCount) line.push(schema.text(" "));
        line.push(...children(node).filter((part) => part.isText));
    };
    content.forEach(walk);
    return line;
}

/** `@tiptap/markdown`, with a reader and a writer of our own. */
export const DocumentMarkdownExtension = Markdown.extend({
    addStorage() {
        return { manager: new MarkdownManager({ extensions: [] }) };
    },
    addCommands() {
        return {
            setContent:
                (content: Content, options?: SetContentOptions) =>
                ({ tr, dispatch, editor }: CommandProps) => {
                    const doc =
                        typeof content === "string"
                            ? markdownOf(editor).read(content)
                            : editor.schema.nodeFromJSON(content);
                    if (dispatch)
                        tr.replaceWith(0, tr.doc.content.size, doc.content).setMeta(
                            "preventUpdate",
                            options?.emitUpdate === false,
                        );
                    return true;
                },
        };
    },
    onBeforeCreate() {
        const { editor } = this;
        const manager = new DocumentMarkdown(editor.schema);
        this.storage.manager = manager;
        editor.markdown = manager;
        editor.getMarkdown = () => manager.write(children(editor.state.doc));
        const { content, contentType } = editor.options;
        if (contentType === "markdown" && typeof content === "string")
            editor.options.content = manager.read(content) as never;
    },
});

/** The editor's own reader and writer, with what `@tiptap/markdown` doesn't know of. */
export const markdownOf = (editor: { markdown?: MarkdownManager }) => editor.markdown as DocumentMarkdown;
