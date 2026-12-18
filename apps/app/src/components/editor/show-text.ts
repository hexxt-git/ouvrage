import type { Node } from "@tiptap/pm/model";
import type { Transaction } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { markdownOf } from "@/components/common/rich-text/document-markdown";
import { commonPairs } from "./diff";

type Placed = { node: Node; from: number; to: number; text: string };

/** Changes only what differs between two blocks, so that a caret elsewhere in the block stays. */
function changeInside(tr: Transaction, { node, from }: Placed, next: Node) {
    const start = node.content.findDiffStart(next.content);
    if (start === null) return;
    const end = node.content.findDiffEnd(next.content)!;
    const overlap = Math.max(0, start - Math.min(end.a, end.b));
    const inside = from + 1;
    tr.replace(inside + start, inside + end.a + overlap, next.slice(start, end.b + overlap));
}

/**
 * Shows another text by changing only the blocks that read differently: the caret, the issues, what is folded and the
 * undo history stay.
 */
export function showText(editor: Editor, markdown: string) {
    const { state, view } = editor;
    const manager = markdownOf(editor);
    const { tr, doc } = state;
    const here: Placed[] = [];
    doc.forEach(
        (node, from) => void here.push({ node, from, to: from + node.nodeSize, text: manager.block(node) }),
    );
    const next: Node[] = [];
    manager.read(markdown).forEach((node) => void next.push(node));
    const texts = next.map(manager.block);
    // The empty line under the text is the editor's.
    while (next.length && !texts[next.length - 1]) next.pop();
    const last = here.findLastIndex(({ text }) => text) + 1;

    const pairs = commonPairs(
        here.slice(0, last).map(({ text }) => text),
        texts.slice(0, next.length),
        (a, b) => a === b,
    );
    // From the end, so that the places still to be changed stay where they are.
    let [endHere, endNext] = [last, next.length];
    for (const [atHere, atNext] of [...pairs.reverse(), [-1, -1] as const]) {
        const old = here.slice(atHere + 1, endHere);
        const fresh = next.slice(atNext + 1, endNext);
        const alike = old.length === fresh.length && old.every(({ node }, at) => node.sameMarkup(fresh[at]!));
        if (alike) for (let at = old.length - 1; at >= 0; at--) changeInside(tr, old[at]!, fresh[at]!);
        else if (old.length || fresh.length) {
            const from = old[0]?.from ?? (atHere < 0 ? 0 : here[atHere]!.to);
            const to = old.at(-1)?.to ?? from;
            if (fresh.length) tr.replaceWith(from, to, fresh);
            else tr.delete(from, to);
        }
        [endHere, endNext] = [atHere, atNext];
    }
    if (tr.docChanged) view.dispatch(tr.setMeta("addToHistory", false).setMeta("preventUpdate", true));
}
