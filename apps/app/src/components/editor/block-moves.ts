import { Extension, type ChainedCommands, type Editor } from "@tiptap/react";
import { Fragment, type Node } from "@tiptap/pm/model";
import { Plugin, PluginKey, Selection, TextSelection, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { foldedAt, foldsOf } from "./folds";
import { MOVED } from "./review";
import { cellAt, moveRows } from "./table-commands";

const ITEMS = ["listItem", "taskItem"];

/** Blocks next to each other in the same parent, that move and go as one. */
export type Blocks = { from: number; to: number };

/** The block around a position that moves as a whole: a list's item, or what stands directly in the document. */
export function blockAround(doc: Node, position: number): number | undefined {
    const $position = doc.resolve(position);
    for (let depth = $position.depth; depth > 0; depth--)
        if (depth === 1 || ITEMS.includes($position.node(depth).type.name)) return $position.before(depth);
    return $position.nodeAfter ? position : undefined;
}

/** A folded heading takes what it hides with it. */
function withHidden(state: EditorState, { from, to }: Blocks): Blocks {
    let end = to;
    if (state.doc.resolve(from).depth === 0)
        state.doc.nodesBetween(from, to, (_node, position, parent) => {
            if (parent === state.doc) end = Math.max(end, foldedAt(state, position)?.end ?? 0);
            return false;
        });
    return { from, to: end };
}

export function blocksFrom(state: EditorState, position: number): Blocks {
    return withHidden(state, { from: position, to: position + state.doc.nodeAt(position)!.nodeSize });
}

/** The blocks the selection touches: items of one list, or whole blocks of the document. */
export function selectedBlocks(state: EditorState): Blocks | undefined {
    const { doc, selection } = state;
    const first = blockAround(doc, selection.from);
    // A selection that stops at the start of a line doesn't take the line.
    const end =
        !selection.empty && selection.$to.parentOffset === 0 && selection.$to.parent.isTextblock
            ? selection.to - 1
            : selection.to;
    const last = blockAround(doc, Math.max(end, selection.from));
    if (first === undefined || last === undefined) return;
    const [$first, $last] = [doc.resolve(first), doc.resolve(last)];
    if ($first.depth > 0 && $first.sameParent($last))
        return { from: first, to: last + doc.nodeAt(last)!.nodeSize };
    if (first === last) return blocksFrom(state, first);
    const [from, to] = [
        $first.depth ? $first.before(1) : first,
        $last.depth ? $last.after(1) : last + doc.nodeAt(last)!.nodeSize,
    ];
    return withHidden(state, { from, to });
}

/** What a block's handle acts on: the selected blocks if it is one of several, or the block alone. */
export function blocksAt(state: EditorState, position: number): Blocks {
    const selected = selectedBlocks(state);
    const several = selected && !state.selection.empty && position >= selected.from && position < selected.to;
    return several && state.doc.resolve(selected.from).depth === state.doc.resolve(position).depth
        ? selected
        : blocksFrom(state, position);
}

export function countBlocks({ doc }: EditorState, { from, to }: Blocks) {
    const $from = doc.resolve(from);
    return doc.resolve(to).index($from.depth) - $from.index();
}

/**
 * Moves blocks past the one before or after them. It is that one which is taken out and put on the other side, so the
 * caret, the issues and the changes in the blocks that move stay as they are.
 */
export function moveBlocks(editor: Editor, { from, to }: Blocks, step: 1 | -1) {
    const { state, view } = editor;
    const { doc, tr } = state;
    const $from = doc.resolve(from);
    const $to = doc.resolve(to);
    if (step < 0) {
        if (!$from.nodeBefore) return false;
        let start = from - $from.nodeBefore.nodeSize;
        if ($from.depth === 0) {
            const { sections, folded } = foldsOf(state);
            for (const { id, position, end } of sections)
                if (folded.has(id) && position < from && end >= from) start = Math.min(start, position);
        }
        const other = doc.slice(start, from).content;
        tr.insert(to, other).delete(start, from);
    } else {
        if (!$to.nodeAfter) return false;
        const { to: end } = blocksFrom(state, to);
        const other = doc.slice(to, end).content;
        // The empty line that ends every text isn't a place to go past.
        if (
            end === doc.content.size &&
            other.childCount === 1 &&
            !other.firstChild!.content.size &&
            other.firstChild!.isTextblock
        )
            return false;
        tr.delete(to, end).insert(from, other);
    }
    view.dispatch(tr.setMeta(MOVED, true).scrollIntoView());
    return true;
}

/** Puts blocks between two others, or between two items. Items put outside a list take a list of their own along. */
export function putBlocks(editor: Editor, { from, to }: Blocks, position: number) {
    if (position >= from && position <= to) return false;
    const { doc, tr, schema } = editor.state;
    const $from = doc.resolve(from);
    const list = $from.parent;
    const inList = $from.depth > 0;
    const target = doc.resolve(position).parent;
    let { content } = doc.slice(from, to);
    if (inList && target.type !== list.type) {
        const item = schema.nodes[target.type.name === "taskList" ? "taskItem" : "listItem"]!;
        content = Fragment.from(
            target === doc
                ? list.type.create(list.attrs, content)
                : content.content.map((node) => item.create(null, node.content)),
        );
    }
    // A list goes with its last item.
    const whole = inList && to - from === list.content.size;
    const old = whole ? { from: from - 1, to: to + 1 } : { from, to };
    tr.insert(position, content).delete(tr.mapping.map(old.from, 1), tr.mapping.map(old.to, -1));
    const landed = position <= old.from ? position : position - (old.to - old.from);
    tr.setSelection(Selection.near(tr.doc.resolve(landed + 1)));
    editor.view.dispatch(tr.setMeta(MOVED, true));
    editor.view.focus();
    return true;
}

export function duplicateBlocks(editor: Editor, { from, to }: Blocks) {
    const { tr, doc } = editor.state;
    editor.view.dispatch(tr.insert(to, doc.slice(from, to).content));
}

export function deleteBlocks(editor: Editor, { from, to }: Blocks) {
    const { tr, doc } = editor.state;
    const $from = doc.resolve(from);
    const alone = $from.depth > 0 && to - from === $from.parent.content.size;
    if (alone) tr.deleteRange($from.before(), $from.after());
    else tr.delete(from, to);
    editor.view.dispatch(tr);
    editor.view.focus();
}

/** Selects all the text of some blocks. */
export function selectBlocks(editor: Editor, { from, to }: Blocks) {
    const { doc } = editor.state;
    const start = TextSelection.near(doc.resolve(from + 1));
    const end = TextSelection.near(doc.resolve(to - 1), -1);
    editor
        .chain()
        .focus(null, { scrollIntoView: false })
        .setTextSelection({ from: start.from, to: end.to })
        .run();
}

/** Turns blocks into another kind, as one step to undo. */
export function turnBlocks(
    editor: Editor,
    { from, to }: Blocks,
    turn: (chain: ChainedCommands) => ChainedCommands,
) {
    const { doc } = editor.state;
    const start = TextSelection.near(doc.resolve(from + 1));
    const end = TextSelection.near(doc.resolve(to - 1), -1);
    const chain = editor.chain().focus(null, { scrollIntoView: false });
    turn(chain.setTextSelection({ from: start.from, to: end.to }))
        .setTextSelection(end.to)
        .run();
}

const picked = new PluginKey<DecorationSet>("pickedBlocks");

/** Shows which blocks a menu or a drag is about; null for none. */
export function markBlocks(editor: Editor, blocks: Blocks | null) {
    if (editor.isDestroyed || (!blocks && picked.getState(editor.state) === DecorationSet.empty)) return;
    editor.view.dispatch(editor.state.tr.setMeta(picked, { blocks }).setMeta("addToHistory", false));
}

const here = (editor: Editor, run: (blocks: Blocks) => boolean | void) => {
    const blocks = selectedBlocks(editor.state);
    return blocks !== undefined && run(blocks) !== false;
};

export const BlockKeys = Extension.create({
    name: "blockKeys",
    addKeyboardShortcuts() {
        const { editor } = this;
        const move = (step: 1 | -1) => () =>
            cellAt(editor.state.doc, editor.state.selection.from)
                ? moveRows(editor, step)
                : here(editor, (blocks) => void moveBlocks(editor, blocks, step));
        return {
            "Mod-Shift-ArrowUp": move(-1),
            "Mod-Shift-ArrowDown": move(1),
            "Mod-d": () => here(editor, (blocks) => duplicateBlocks(editor, blocks)),
        };
    },
    addProseMirrorPlugins: () => [
        new Plugin<DecorationSet>({
            key: picked,
            state: {
                init: () => DecorationSet.empty,
                apply(tr, value) {
                    const meta = tr.getMeta(picked) as { blocks: Blocks | null } | undefined;
                    if (!meta) return tr.docChanged ? DecorationSet.empty : value;
                    if (!meta.blocks) return DecorationSet.empty;
                    const { from, to } = meta.blocks;
                    const marks: Decoration[] = [];
                    const { depth } = tr.doc.resolve(from);
                    tr.doc.nodesBetween(from, to, (node, position) => {
                        if (tr.doc.resolve(position).depth < depth) return true;
                        if (position >= from)
                            marks.push(
                                Decoration.node(position, position + node.nodeSize, { class: "picked" }),
                            );
                        return false;
                    });
                    return DecorationSet.create(tr.doc, marks);
                },
            },
            props: { decorations: (state) => picked.getState(state) },
        }),
    ],
});
