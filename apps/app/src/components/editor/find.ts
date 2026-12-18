import type { Node } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { Extension, useEditorState, type Editor } from "@tiptap/react";
import { textOf, type Range } from "./passages";

type Find = {
    open: boolean;
    /** Goes up each time the bar is asked for, so that it takes the focus again. */
    asked: number;
    query: string;
    matches: Range[];
    /** Which of the matches is shown; -1 without any. */
    current: number;
    /** Goes up whenever the current match should come into view. */
    reveal: number;
    decorations: DecorationSet;
};
type Action = {
    open?: boolean;
    query?: string;
    step?: 1 | -1;
    /** Goes to the first match from here on. */
    past?: number;
};

const key = new PluginKey<Find>("find");
const EMPTY: Find = {
    open: false,
    asked: 0,
    query: "",
    matches: [],
    current: -1,
    reveal: 0,
    decorations: DecorationSet.empty,
};

/** Without accents or case, and as long as the text it stands for. */
const even = (text: string) =>
    [...text]
        .map((letter) => {
            const bare = letter.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
            return bare.length === letter.length ? bare : letter;
        })
        .join("")
        .replace(/[\u00a0\u202f]/g, " ")
        .replace(/’/g, "'");

function matchesIn(doc: Node, query: string): Range[] {
    const words = even(query);
    if (!words.trim()) return [];
    const matches: Range[] = [];
    doc.descendants((node, position) => {
        if (!node.isTextblock) return true;
        const text = even(textOf(node));
        for (let at = text.indexOf(words); at >= 0; at = text.indexOf(words, at + words.length))
            matches.push({ from: position + 1 + at, to: position + 1 + at + words.length });
        return false;
    });
    return matches;
}

const decorate = (doc: Node, matches: Range[], current: number) =>
    DecorationSet.create(
        doc,
        matches.map(({ from, to }, at) =>
            Decoration.inline(from, to, { class: at === current ? "found found-current" : "found" }),
        ),
    );

export const FindExtension = Extension.create({
    name: "find",
    addProseMirrorPlugins: () => [
        new Plugin<Find>({
            key,
            state: {
                init: () => EMPTY,
                apply(tr, value) {
                    const action = tr.getMeta(key) as Action | undefined;
                    if (!action && !(value.open && tr.docChanged)) return value;
                    const next = {
                        ...value,
                        open: action?.open ?? value.open,
                        query: action?.query ?? value.query,
                    };
                    if (!next.open) return { ...EMPTY, query: next.query, asked: value.asked };
                    if (action?.open) next.asked++;
                    const changed = next.query !== value.query || !value.open;
                    if (changed || tr.docChanged) next.matches = matchesIn(tr.doc, next.query);
                    const count = next.matches.length;
                    // A new search starts from the caret, and an edit keeps the place.
                    const from = changed
                        ? tr.selection.from
                        : (action?.past ?? tr.mapping.map(value.matches[value.current]?.from ?? 0));
                    if (changed || tr.docChanged)
                        next.current = count
                            ? Math.max(
                                  next.matches.findIndex((match) => match.from >= from),
                                  0,
                              )
                            : -1;
                    if (action?.step && count) next.current = (next.current + action.step + count) % count;
                    if ((changed || action?.step || action?.past !== undefined) && count) next.reveal++;
                    next.decorations = decorate(tr.doc, next.matches, next.current);
                    return next;
                },
            },
            props: { decorations: (state) => key.getState(state)?.decorations },
        }),
    ],
});

const dispatch = (editor: Editor, action: Action) =>
    editor.view.dispatch(editor.state.tr.setMeta(key, action).setMeta("addToHistory", false));

export const findOf = (editor: Editor) => key.getState(editor.state) ?? EMPTY;
export const useFind = (editor: Editor) =>
    useEditorState({ editor, selector: ({ editor }) => findOf(editor), equalityFn: Object.is });

/** Opens the search, for the selected words if there are any. */
export function openFind(editor: Editor) {
    const { doc, selection } = editor.state;
    const selected = selection.empty ? "" : doc.textBetween(selection.from, selection.to, "\n", " ");
    dispatch(editor, { open: true, ...(selected && !selected.includes("\n") && { query: selected }) });
}

export const searchFor = (editor: Editor, query: string) => dispatch(editor, { query });
export const stepFind = (editor: Editor, step: 1 | -1) => dispatch(editor, { step });

/** Closes the search, with what it found last selected. */
export function closeFind(editor: Editor) {
    const { matches, current } = findOf(editor);
    const { tr } = editor.state;
    const match = matches[current];
    if (match) tr.setSelection(TextSelection.create(tr.doc, match.from, match.to));
    editor.view.dispatch(tr.setMeta(key, { open: false } satisfies Action).setMeta("addToHistory", false));
    editor.view.focus();
}

const put = (tr: Transaction, { from, to }: Range, text: string) =>
    text ? tr.insertText(text, from, to) : tr.delete(from, to);

/** Puts other words in the place of the current match, and goes to the next. */
export function replaceFound(editor: Editor, text: string) {
    const { matches, current } = findOf(editor);
    const match = matches[current];
    if (!match) return;
    const action: Action = { past: match.from + text.length };
    editor.view.dispatch(put(editor.state.tr, match, text).setMeta(key, action));
}

/** Every match at once, as one step to undo. */
export function replaceAllFound(editor: Editor, text: string) {
    const { matches } = findOf(editor);
    const { tr } = editor.state;
    for (const match of [...matches].reverse()) put(tr, match, text);
    if (matches.length) editor.view.dispatch(tr);
    return matches.length;
}
