import { useEffect } from "react";
import type { Node } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { Extension, useEditorState, type Editor } from "@tiptap/react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { i18n } from "@/i18n";
import { ReviewHosts } from "./review";

/** A heading and all that is under it, down to the next heading of its level or above. */
export type Section = {
    id: string;
    position: number;
    level: number;
    text: string;
    from: number;
    end: number;
};

type Folds = {
    sections: Section[];
    /** The ids of the folded ones. */
    folded: ReadonlySet<string>;
    decorations: DecorationSet;
};
type Action = { fold?: string[]; unfold?: string[]; set?: string[] };

const key = new PluginKey<Folds>("folds");
const EMPTY: Folds = { sections: [], folded: new Set(), decorations: DecorationSet.empty };

export const foldsOf = (state: EditorState) => key.getState(state) ?? EMPTY;

let made = 0;

/** `known` has the ids of the headings that were there before, by where they stand now. */
function sectionsOf(doc: Node, known = new Map<number, string>()): Section[] {
    const sections: Section[] = [];
    let open: Section[] = [];
    doc.forEach((node, position) => {
        if (node.type.name !== "heading") return;
        const level = node.attrs.level as number;
        for (const section of open) if (section.level >= level) section.end = position;
        open = open.filter((section) => section.level < level);
        const section = {
            id: known.get(position) ?? `s${++made}`,
            position,
            level,
            text: node.textContent,
            from: position + node.nodeSize,
            end: doc.content.size,
        };
        open.push(section);
        sections.push(section);
    });
    return sections;
}

/** How a folded heading is remembered: by its words, and which of those that read the same it is. */
function namesOf(sections: Section[]) {
    const seen = new Map<string, number>();
    return sections.map(({ level, text }) => {
        const name = `${level} ${text.trim()}`;
        const count = (seen.get(name) ?? 0) + 1;
        seen.set(name, count);
        return count > 1 ? `${name} (${count})` : name;
    });
}

const hidesNothing = ({ from, end }: Section) => from >= end;

function decorate(doc: Node, sections: Section[], folded: ReadonlySet<string>, hosts: ReviewHosts) {
    const decorations: Decoration[] = [];
    let hiddenTo = 0;
    const closed = new Map(
        sections.filter(({ id }) => folded.has(id)).map((section) => [section.position, section]),
    );
    const counts = new Map<number, number>();
    let outer = -1;
    doc.forEach((node, position) => {
        const to = position + node.nodeSize;
        if (position < hiddenTo) {
            decorations.push(Decoration.node(position, to, { class: "folded-away" }));
            if (node.content.size || node.isAtom) counts.set(outer, (counts.get(outer) ?? 0) + 1);
            return;
        }
        const section = closed.get(position);
        if (section) [hiddenTo, outer] = [section.end, position];
    });
    for (const section of sections) {
        const { id, position } = section;
        if (hidesNothing(section)) continue;
        const count = counts.get(position);
        if (closed.has(position) && count)
            decorations.push(
                Decoration.node(position, section.from, {
                    class: "folded",
                    "data-hidden": i18n.t("editor.folds.hidden", { count }),
                }),
            );
        decorations.push(
            Decoration.widget(
                position + 1,
                () => {
                    const element = document.createElement("span");
                    element.contentEditable = "false";
                    element.className = "fold-host";
                    hosts.add(id, element);
                    return element;
                },
                {
                    key: `fold:${id}`,
                    side: -1,
                    ignoreSelection: true,
                    stopEvent: () => true,
                    destroy: (element) => hosts.remove(id, element as HTMLElement),
                },
            ),
        );
    }
    return DecorationSet.create(doc, decorations);
}

/** The folded headings that hide a place. */
const hiding = ({ sections, folded }: Folds, place: number) =>
    sections.filter(({ id, from, end }) => folded.has(id) && place >= from && place < end);

const idsOf = (sections: Section[]) => sections.map(({ id }) => id);

const act = (tr: Transaction, action: Action) => tr.setMeta(key, action).setMeta("addToHistory", false);

export const FoldExtension = Extension.create<object, { hosts: ReviewHosts }>({
    name: "folds",
    addStorage: () => ({ hosts: new ReviewHosts() }),
    addKeyboardShortcuts() {
        const { editor } = this;
        return {
            "Mod-.": () => toggleHere(editor),
            // Joining the first hidden line to its heading would look like losing it.
            Delete: () => {
                const { empty, $from } = editor.state.selection;
                if (!empty || $from.depth !== 1 || $from.parentOffset < $from.parent.content.size)
                    return false;
                const section = foldedAt(editor.state, $from.before());
                if (!section) return false;
                setFolded(editor, [section], false);
                return true;
            },
        };
    },
    addProseMirrorPlugins() {
        const { storage } = this;
        return [
            new Plugin<Folds>({
                key,
                state: {
                    init: (_config, { doc }) => {
                        const sections = sectionsOf(doc);
                        const folded = new Set<string>();
                        return {
                            sections,
                            folded,
                            decorations: decorate(doc, sections, folded, storage.hosts),
                        };
                    },
                    apply(tr, value) {
                        const action = tr.getMeta(key) as Action | undefined;
                        if (!action && !tr.docChanged) return value;
                        let { sections } = value;
                        if (tr.docChanged) {
                            const known = new Map<number, string>();
                            for (const { id, position } of value.sections) {
                                const { pos, deletedAfter } = tr.mapping.mapResult(position, 1);
                                if (!deletedAfter) known.set(pos, id);
                            }
                            sections = sectionsOf(tr.doc, known);
                        }
                        const folded = new Set(idsOf(sections).filter((id) => value.folded.has(id)));
                        for (const id of action?.fold ?? []) folded.add(id);
                        for (const id of action?.unfold ?? []) folded.delete(id);
                        if (action?.set) {
                            folded.clear();
                            const names = namesOf(sections);
                            sections.forEach(
                                ({ id }, at) => action.set!.includes(names[at]!) && folded.add(id),
                            );
                        }
                        // Rebuilding what each of hundreds of headings has takes longer than moving it along.
                        const same =
                            !action &&
                            !folded.size &&
                            sections.length === value.sections.length &&
                            sections.every((section, at) => {
                                const before = value.sections[at]!;
                                return (
                                    section.id === before.id && hidesNothing(section) === hidesNothing(before)
                                );
                            });
                        const decorations = same
                            ? value.decorations.map(tr.mapping, tr.doc)
                            : decorate(tr.doc, sections, folded, storage.hosts);
                        return { sections, folded, decorations };
                    },
                },
                props: { decorations: (state) => foldsOf(state).decorations },
                // Wherever the caret goes, it can be seen.
                appendTransaction(transactions, _before, state) {
                    const moved = transactions.some(
                        (tr) => tr.selectionSet || (tr.docChanged && !tr.getMeta("preventUpdate")),
                    );
                    if (!moved || !state.selection.empty) return;
                    const shut = hiding(foldsOf(state), state.selection.from);
                    return shut.length ? act(state.tr, { unfold: idsOf(shut) }) : null;
                },
            }),
        ];
    },
});

export const foldHostsOf = (editor: Editor) =>
    (editor.storage as unknown as { folds: { hosts: ReviewHosts } }).folds.hosts;

/** Where a section stands now; what is drawn of it may be from before the last edit. */
export const sectionBy = (editor: Editor, id: string) =>
    foldsOf(editor.state).sections.find((section) => section.id === id);

/** The headings that can be folded, the same until one of them changes. */
export const useFoldable = (editor: Editor) =>
    useEditorState({
        editor,
        selector: ({ editor }) => {
            const { sections, folded } = foldsOf(editor.state);
            return sections
                .filter((section) => !hidesNothing(section))
                .map(({ id, text }) => ({ id, text, shut: folded.has(id) }));
        },
    });

/** The section of the heading at a position, when it is folded. */
export const foldedAt = (state: EditorState, position: number) => {
    const { sections, folded } = foldsOf(state);
    return sections.find((section) => section.position === position && folded.has(section.id));
};

export function toggleSection(editor: Editor, id: string) {
    const section = sectionBy(editor, id);
    if (section) setFolded(editor, [section], !foldsOf(editor.state).folded.has(id));
}

export function setFolded(editor: Editor, sections: Section[], folded: boolean) {
    const { tr, selection } = editor.state;
    act(tr, folded ? { fold: idsOf(sections) } : { unfold: idsOf(sections) });
    // A caret about to be hidden waits at the end of the heading.
    const shut = folded && sections.find(({ from, end }) => selection.from >= from && selection.from < end);
    if (shut) tr.setSelection(TextSelection.create(tr.doc, shut.from - 1));
    editor.view.dispatch(tr);
}

/** Folds or opens the section the caret is in: the innermost one. */
function toggleHere(editor: Editor) {
    const { selection } = editor.state;
    const { sections, folded } = foldsOf(editor.state);
    const here = sections.findLast(({ position, end }) => selection.from > position && selection.from < end);
    if (!here || hidesNothing(here)) return false;
    setFolded(editor, [here], !folded.has(here.id));
    return true;
}

export function foldAll(editor: Editor, folded: boolean) {
    const { sections } = foldsOf(editor.state);
    const [title, ...others] = sections;
    // The title's section is the whole document.
    const all = title?.level === 1 && title.position === 0 ? others : sections;
    setFolded(
        editor,
        all.filter((section) => !hidesNothing(section)),
        folded,
    );
}

/** Opens whatever hides a place in the text. */
export function unfoldAt(editor: Editor, place: number) {
    const shut = hiding(foldsOf(editor.state), place);
    if (shut.length) setFolded(editor, shut, false);
    return shut.length > 0;
}

/** How each document was left on this device, the last ones opened. */
const REMEMBERED = 60;
const useStore = create<{ documents: Record<string, string[]> }>()(
    persist((): { documents: Record<string, string[]> } => ({ documents: {} }), { name: "folded" }),
);

/** Folds what the person left folded, and remembers what they fold. */
export function useRememberedFolds(editor: Editor, id: string) {
    useEffect(() => {
        const left = useStore.getState().documents[id];
        if (left?.length) editor.view.dispatch(act(editor.state.tr, { set: left }));
        let last = foldsOf(editor.state).folded;
        const onTransaction = () => {
            const { folded, sections } = foldsOf(editor.state);
            if (folded === last || (!folded.size && !last.size)) return;
            last = folded;
            const names = namesOf(sections).filter((_, at) => folded.has(sections[at]!.id));
            useStore.setState(({ documents }) => {
                const { [id]: _, ...others } = documents;
                const kept = Object.entries(others).slice(-REMEMBERED);
                return { documents: Object.fromEntries(names.length ? [...kept, [id, names]] : kept) };
            });
        };
        editor.on("transaction", onTransaction);
        return () => void editor.off("transaction", onTransaction);
    }, [editor, id]);
}
