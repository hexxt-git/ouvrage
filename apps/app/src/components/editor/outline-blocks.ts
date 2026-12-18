import type { Node } from "@tiptap/pm/model";
import type { BlockName, InsertName } from "@/components/common/rich-text/blocks";

/** A block as the outline names it. `at` counts the blocks from its section's heading. */
export type OutlineBlock = { at: number; kind: BlockName | InsertName; text: string };

const TEXT_MAX = 80;

const LISTS = { bulletList: "bullets", orderedList: "numbers", taskList: "checklist" } as const;
type ListName = keyof typeof LISTS;

/** The words a block starts with, without reading all of a long one. */
function startOf(block: Node, between = " ") {
    let text = "";
    block.descendants((node) => {
        if (text.length >= TEXT_MAX) return false;
        if (node.isTextblock && text) text += between;
        if (node.isText) text += node.text;
    });
    return text.trim().slice(0, TEXT_MAX);
}

function read(node: Node): Omit<OutlineBlock, "at"> | null {
    const { name } = node.type;
    if (name in LISTS) return { kind: LISTS[name as ListName], text: startOf(node.firstChild ?? node) };
    if (name === "table") return { kind: "table", text: startOf(node.firstChild ?? node, " · ") };
    if (name === "codeBlock") return { kind: "code", text: startOf(node) };
    if (name === "blockquote") return { kind: node.attrs.callout ? "callout" : "quote", text: startOf(node) };
    if (name !== "paragraph") return null;
    const text = startOf(node);
    if (text) return { kind: "text", text };
    let caption: string | undefined;
    node.forEach(({ type, attrs }) => {
        if (type.name === "image") caption ??= String(attrs.alt ?? "");
    });
    return caption === undefined ? null : { kind: "image", text: caption };
}

/** A block that wasn't edited is the same node as before, so each is read once. */
const known = new WeakMap<Node, Omit<OutlineBlock, "at"> | null>();

/** What is between two places, empty lines and dividers left out. */
export function blocksIn(doc: Node, from: number, to: number): OutlineBlock[] {
    const blocks: OutlineBlock[] = [];
    let at = 0;
    for (let position = from; position < to; at++) {
        const node = doc.nodeAt(position);
        if (!node) break;
        position += node.nodeSize;
        if (!known.has(node)) known.set(node, read(node));
        const block = known.get(node);
        if (block) blocks.push({ at, ...block });
    }
    return blocks;
}

/** Where the block `at` of a section stands now. */
export function placeOfBlock(doc: Node, from: number, at: number): number | undefined {
    let position = from;
    for (let count = 0; count < at; count++) position += doc.nodeAt(position)?.nodeSize ?? 0;
    return doc.nodeAt(position) ? position : undefined;
}
