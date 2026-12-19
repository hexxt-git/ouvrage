import type { Fragment, Node } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { Extension, useEditorState, type Editor } from "@tiptap/react";
import type { ProposedEdit, ReviewIssue } from "@ouvrage/shared";
import { diffWords, type DiffPart } from "./diff";
import {
    contentOf,
    endOfSection,
    findBlocks,
    findHeading,
    findImage,
    findInHeading,
    findPassage,
    lineAt,
    replacePassage,
    sectionContains,
    type Range,
} from "./passages";

export type OpenIssue = ReviewIssue & Range;
type PlacedEdit = ProposedEdit & Range;

/** The pending edits of one line, accepted or rejected together, or a passage to add after `to`. */
export type Change = Range & {
    id: string;
    edits: PlacedEdit[];
    /** The HTML tag the line has, for its typography. */
    tag: string;
    parts: DiffPart[];
    /** What is added, for a new passage. */
    added: Fragment | null;
    /** What is added takes the place of an image or of whole blocks; nothing is when they only go. */
    swaps?: boolean;
};

type Review = {
    issues: ReviewIssue[];
    edits: PlacedEdit[];
    /** Where each issue stands; one that has no place is settled. */
    places: Record<string, Range>;
    /** In the order of the text, without those a pending edit deals with. */
    open: OpenIssue[];
    changes: Change[];
    /** What the active issue suggests, as a change in the text that isn't proposed yet. */
    fix: Change | null;
    active: string | null;
    hovered: string | null;
    /** The change that previous and next start from. */
    current: string | null;
    /** Goes up whenever the active issue or the current change should come into view. */
    reveal: number;
    /** The active issue was opened by a press on its passage: focus stays in the text. */
    inText: boolean;
    /** The active issue, when it is no longer among those given: it stays until it is closed. */
    held: string | null;
    /** What was just accepted, until the next edit. */
    fresh: Range[];
    decorations: DecorationSet;
};

type Action = Partial<Pick<Review, "issues" | "active" | "hovered" | "current" | "fresh">> & {
    propose?: ProposedEdit[];
    settled?: string[];
    reveal?: true;
};

const key = new PluginKey<Review>("review");

const EMPTY: Review = {
    issues: [],
    edits: [],
    places: {},
    open: [],
    changes: [],
    fix: null,
    active: null,
    hovered: null,
    current: null,
    reveal: 0,
    inText: false,
    held: null,
    fresh: [],
    decorations: DecorationSet.empty,
};

export const reviewOf = (state: EditorState) => key.getState(state) ?? EMPTY;

export const useReview = (editor: Editor) =>
    useEditorState({ editor, selector: ({ editor }) => reviewOf(editor.state), equalityFn: Object.is });

/** Whether the text can be changed, followed as it is locked and opened again. */
export const useEditable = (editor: Editor) =>
    useEditorState({ editor, selector: ({ editor }) => editor.isEditable });

const act = (tr: Transaction, action: Action) => tr.setMeta(key, action).setMeta("addToHistory", false);
const dispatch = (editor: Editor, action: Action) => editor.view.dispatch(act(editor.state.tr, action));

/** Follows a passage through an edit; undefined once all of it was deleted or replaced. */
function follow(tr: Transaction, range: Range): Range | undefined {
    if (range.from === range.to) {
        const at = tr.mapping.map(range.from, -1);
        return { from: at, to: at };
    }
    const from = tr.mapping.mapResult(range.from, 1);
    const to = tr.mapping.mapResult(range.to, -1);
    if ((from.deletedAfter && to.deletedBefore) || from.pos >= to.pos) return;
    return { from: from.pos, to: to.pos };
}

/** On the transaction that puts blocks somewhere else. */
export const MOVED = "movedBlocks";

/** A passage that is taken out and put back, by a move or by undoing one, is still the same. */
function findMoved(tr: Transaction, { before, section, image, blocks }: ProposedEdit) {
    if (image) return findImage(tr.doc, image);
    if (blocks) return findBlocks(tr.doc, section, before) ?? findBlocks(tr.doc, "", before);
    if (!before) return;
    return (
        findPassage(tr.doc, section, before) ??
        (tr.getMeta(MOVED) ? findPassage(tr.doc, "", before) : undefined)
    );
}

const wordings = new WeakMap<ReviewIssue, string>();

/** The words of what an issue suggests adding, without their Markdown, as `sectionContains` reads a section. */
function wordingOf(editor: Editor, issue: ReviewIssue) {
    const known = wordings.get(issue);
    if (known !== undefined || !issue.suggestion) return known;
    const content = contentOf(editor.schema, editor.markdown!.parse(issue.suggestion));
    const words = content.textBetween(0, content.size, "\n");
    wordings.set(issue, words);
    return words;
}

/** The server counts open issues by the same rule (`stands` in its `issues.ts`). */
function placeOf(editor: Editor, doc: Node, issue: ReviewIssue, known?: Range): Range | undefined {
    if (issue.quote) return known ?? findPassage(doc, issue.section, issue.quote);
    const added = wordingOf(editor, issue);
    if (added && sectionContains(doc, issue.section, added)) return;
    return known ?? findHeading(doc, issue.section);
}

function changesOf(editor: Editor, doc: Node, edits: PlacedEdit[]): Change[] {
    const lines = new Map<number, Change>();
    for (const edit of edits) {
        if (edit.image) {
            const { before, after } = lineAt(doc, edit.from)!;
            lines.set(before + 0.5, {
                id: edit.id,
                edits: [edit],
                from: before,
                to: after,
                tag: "div",
                parts: [],
                added: contentOf(editor.schema, editor.markdown!.parse(edit.after)),
                swaps: true,
            });
            continue;
        }
        if (edit.blocks) {
            const { id, from, to, after } = edit;
            lines.set(from + 0.5, {
                id,
                edits: [edit],
                from,
                to,
                tag: "div",
                parts: [],
                added: after ? contentOf(editor.schema, editor.markdown!.parse(after)) : null,
                swaps: true,
            });
            continue;
        }
        if (!edit.before) {
            lines.set(-edit.from, {
                id: edit.id,
                edits: [edit],
                from: edit.from,
                to: edit.to,
                tag: "div",
                parts: [],
                added: contentOf(editor.schema, editor.markdown!.parse(edit.after)),
            });
            continue;
        }
        const line = lineAt(doc, edit.from)!;
        const shared = lines.get(line.before);
        if (shared) shared.edits.push(edit);
        else
            lines.set(line.before, {
                id: edit.id,
                edits: [edit],
                from: line.before,
                to: line.after,
                tag: line.node.type.name === "heading" ? `h${line.node.attrs.level}` : "p",
                parts: [],
                added: null,
            });
    }
    for (const change of lines.values()) {
        if (change.added || change.swaps) continue;
        const { text, start } = lineAt(doc, change.edits[0]!.from)!;
        change.edits.sort((a, b) => b.from - a.from);
        const after = change.edits.reduce((found, { from, to, after }) => {
            const head = found.slice(0, from - start);
            const tail = found.slice(to - start);
            return after ? head + after + tail : `${head.trimEnd()}${tail}`;
        }, text);
        change.parts = diffWords(text, after);
    }
    return [...lines.values()].sort((a, b) => a.to - b.to);
}

/** Null when there is nothing to suggest, or when its line has proposed changes already. */
function fixOf(editor: Editor, doc: Node, { open, active, changes }: Review): Change | null {
    const issue = open.find(({ id }) => id === active);
    if (!issue || issue.suggestion === null) return null;
    const { id, section, quote, suggestion } = issue;
    const at = gapOf(doc, issue);
    if (!quote && at === undefined) return null;
    const { from, to } = at === undefined ? issue : { from: at, to: at };
    if (quote && changes.some((change) => from >= change.from && to <= change.to)) return null;
    const edit: PlacedEdit = {
        id,
        section,
        before: quote ?? "",
        after: suggestion,
        issueId: id,
        state: "pending",
        from,
        to,
    };
    return changesOf(editor, doc, [edit])[0]!;
}

/** Widgets are only empty boxes: React draws in them, through `ReviewHosts`. */
function host(hosts: ReviewHosts, id: string) {
    return () => {
        const element = document.createElement("div");
        element.contentEditable = "false";
        element.className = "change-host";
        element.dataset.host = id;
        hosts.add(id, element);
        return element;
    };
}

/** The box in the text that says something is missing from a section. */
export const gapHost = (id: string) => `gap:${id}`;

/** Where that box stands: there are no words to underline. */
export const gapOf = (doc: Node, { quote, section }: ReviewIssue) =>
    quote ? undefined : endOfSection(doc, section);

/** The box under a passage where its issue is settled. */
export const settleHost = (id: string) => `settle:${id}`;

/** After the line a position is in, or after its whole table: a cell is too narrow for buttons. */
function under(doc: Node, position: number): number {
    const $position = doc.resolve(position);
    for (let depth = 1; depth <= $position.depth; depth++)
        if ($position.node(depth).type.spec.tableRole === "table") return $position.after(depth);
    return lineAt(doc, position)?.after ?? position;
}

/** The old words struck and the new ones after them, within the line. */
function marksOf({ from, parts }: Change): Decoration[] {
    const marks: Decoration[] = [];
    let at = from + 1;
    for (const { type, text } of parts) {
        if (type === "added") {
            const added = () => {
                const element = document.createElement("ins");
                element.className = "word-added";
                element.contentEditable = "false";
                element.textContent = text;
                return element;
            };
            marks.push(Decoration.widget(at, added, { key: `added:${at}:${text}`, side: -1 }));
            continue;
        }
        if (type === "removed")
            marks.push(Decoration.inline(at, at + text.length, { class: "word-removed" }));
        at += text.length;
    }
    return marks;
}

/** What stands for an issue in the text, from its first piece to its last. */
export const piecesOf = (editor: Editor, id: string) => [
    ...editor.view.dom.querySelectorAll<HTMLElement>(
        `[data-issue="${CSS.escape(id)}"], [data-host="${CSS.escape(gapHost(id))}"]`,
    ),
];

function decorate(doc: Node, review: Review, hosts: ReviewHosts) {
    const decorations: Decoration[] = [];
    const box = (id: string, at: number, side: number) =>
        Decoration.widget(at, host(hosts, id), {
            key: id,
            side,
            ignoreSelection: true,
            stopEvent: () => true,
            destroy: (element) => hosts.remove(id, element as HTMLElement),
        });
    for (const issue of review.open) {
        const { id, category, from, to } = issue;
        const gap = gapOf(doc, issue);
        decorations.push(
            gap === undefined
                ? Decoration.inline(from, to, {
                      class: `issue issue-${category}`,
                      "data-issue": id,
                      ...(id === review.active && { "data-active": review.fix ? "fix" : "" }),
                      ...(id === review.hovered && { "data-hovered": "" }),
                  })
                : box(gapHost(id), gap, 2),
        );
        if (id !== review.active) continue;
        decorations.push(
            gap === undefined ? box(settleHost(id), under(doc, from), -1) : box(settleHost(id), gap, 3),
        );
        if (review.fix) decorations.push(...marksOf(review.fix));
    }
    for (const { from, to } of review.fresh)
        decorations.push(Decoration.inline(from, to, { class: "fresh" }));
    for (const change of review.changes) {
        const { id, from, to, added, swaps } = change;
        if (change.edits[0]!.blocks)
            doc.forEach((node, offset) => {
                const end = offset + node.nodeSize;
                if (offset < from || end > to) return;
                const look = { class: "change-old change-block", "data-change": id };
                decorations.push(Decoration.node(offset, end, look));
            });
        else if (!added || swaps)
            decorations.push(
                Decoration.node(from, to, { class: swaps ? "change-old" : "change-line", "data-change": id }),
                ...marksOf(change),
            );
        if (added) decorations.push(box(id, to, swaps ? -1 : 1));
        // One is settled at a time, and an open issue comes first.
        if (id === review.current && !review.active)
            decorations.push(
                added || swaps
                    ? box(settleHost(id), to, swaps ? 0 : 1)
                    : box(settleHost(id), under(doc, from + 1), -1),
            );
    }
    return DecorationSet.create(doc, decorations);
}

/** The boxes the document holds for each change, as a store React can read. */
export class ReviewHosts {
    private elements: ReadonlyMap<string, HTMLElement> = new Map();
    private readonly listeners = new Set<() => void>();

    // A widget is redrawn while ProseMirror updates the page, which may be during a React render.
    private set(elements: Map<string, HTMLElement>) {
        this.elements = elements;
        queueMicrotask(() => this.listeners.forEach((listener) => listener()));
    }
    add(id: string, element: HTMLElement) {
        this.set(new Map(this.elements).set(id, element));
    }
    remove(id: string, element: HTMLElement) {
        if (this.elements.get(id) !== element) return;
        const elements = new Map(this.elements);
        elements.delete(id);
        this.set(elements);
    }
    read = () => this.elements;
    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => void this.listeners.delete(listener);
    };
}

export const hostsOf = (editor: Editor) =>
    (editor.storage as unknown as { review: { hosts: ReviewHosts } }).review.hosts;

/**
 * The AI's side of the document: the issues underlined in the text and the edits it proposes, shown as
 * diffs. Both follow their passage through every edit, and nothing of them is in the document itself.
 */
export const ReviewExtension = Extension.create<object, { hosts: ReviewHosts }>({
    name: "review",

    addStorage: () => ({ hosts: new ReviewHosts() }),

    addKeyboardShortcuts() {
        return {
            "Alt-ArrowDown": () => stepIssue(this.editor, 1),
            "Alt-ArrowUp": () => stepIssue(this.editor, -1),
            Escape: () => {
                if (!reviewOf(this.editor.state).active) return false;
                openIssue(this.editor, null);
                return true;
            },
        };
    },

    addProseMirrorPlugins() {
        const { editor, storage } = this;
        return [
            new Plugin<Review>({
                key,
                state: {
                    init: () => EMPTY,
                    apply(tr, value) {
                        const action = tr.getMeta(key) as Action | undefined;
                        if (!action && !tr.docChanged) return value;
                        const { propose = [], settled = [], reveal, ...patch } = action ?? {};
                        const next: Review = { ...value, ...patch };
                        if (reveal) next.reveal = value.reveal + 1;
                        if ("active" in patch) next.inText = !reveal;

                        if (patch.issues) {
                            const open = value.issues.find(({ id }) => id === value.active);
                            next.held =
                                open && !patch.issues.some(({ id }) => id === open.id) ? open.id : null;
                            if (open && next.held) next.issues = [...patch.issues, open];
                        }
                        if (next.held && next.held !== next.active) {
                            const left = <Item extends { id: string }>(items: Item[]) =>
                                items.filter(({ id }) => id !== next.held);
                            next.issues = left(next.issues);
                            next.open = left(next.open);
                            next.held = null;
                        }
                        if (tr.docChanged || patch.issues || propose.length || settled.length) {
                            if (tr.docChanged && !patch.fresh) next.fresh = [];
                            next.edits = value.edits.flatMap((edit) => {
                                const range = settled.includes(edit.id)
                                    ? undefined
                                    : (follow(tr, edit) ?? findMoved(tr, edit));
                                return range ? [{ ...edit, ...range }] : [];
                            });
                            for (const edit of propose) {
                                const added = !edit.before && !edit.image;
                                const at = added ? endOfSection(tr.doc, edit.section) : undefined;
                                const range = edit.image
                                    ? findImage(tr.doc, edit.image)
                                    : edit.before
                                      ? edit.blocks
                                          ? findBlocks(tr.doc, edit.section, edit.before)
                                          : (findPassage(tr.doc, edit.section, edit.before) ??
                                            findInHeading(tr.doc, edit.section, edit.before))
                                      : at !== undefined && { from: at, to: at };
                                if (!range) continue;
                                // A newer proposal for the same words takes the older one's place.
                                next.edits = next.edits.filter(
                                    ({ from, to }) => from >= range.to || to <= range.from,
                                );
                                next.edits.push({ ...edit, ...range });
                            }
                            next.places = {};
                            for (const issue of next.issues) {
                                const before = value.issues.find(({ id }) => id === issue.id);
                                const moved =
                                    before && before.quote !== issue.quote && placeOf(editor, tr.doc, issue);
                                if (moved) {
                                    next.places[issue.id] = moved;
                                    continue;
                                }
                                const known = value.places[issue.id];
                                const range = placeOf(editor, tr.doc, issue, known && follow(tr, known));
                                if (range) next.places[issue.id] = range;
                            }
                            next.changes = changesOf(editor, tr.doc, next.edits);
                            const handled = new Set(next.edits.map(({ issueId }) => issueId));
                            next.open = next.issues
                                .filter(
                                    ({ id, dismissed }) => !dismissed && !handled.has(id) && next.places[id],
                                )
                                .map((issue) => ({ ...issue, ...next.places[issue.id]! }))
                                .sort((a, b) => a.from - b.from);
                        }
                        if (!next.open.some(({ id }) => id === next.active)) next.active = null;
                        if (!next.changes.some(({ id }) => id === next.current))
                            next.current = next.changes[0]?.id ?? null;
                        next.fix = fixOf(editor, tr.doc, next);
                        next.decorations = decorate(tr.doc, next, storage.hosts);
                        return next;
                    },
                },
                props: {
                    decorations: (state) => reviewOf(state).decorations,
                    handleClick(view, _position, { target }) {
                        const { active, current } = reviewOf(view.state);
                        const issue = issueUnder(target);
                        const change = issue ? null : changeUnder(target);
                        if (issue !== active || (change && change !== current))
                            view.dispatch(
                                act(view.state.tr, { active: issue, ...(change && { current: change }) }),
                            );
                        return false;
                    },
                    handleDOMEvents: {
                        mouseover: (_view, { target }) => hoverIssue(editor, issueUnder(target)),
                        mouseleave: () => hoverIssue(editor, null),
                    },
                },
            }),
        ];
    },
});

const issueUnder = (target: EventTarget | null) =>
    (target instanceof Element && target.closest<HTMLElement>("[data-issue]")?.dataset.issue) || null;

const changeUnder = (target: EventTarget | null) =>
    (target instanceof Element && target.closest<HTMLElement>("[data-change]")?.dataset.change) || null;

export const setIssues = (editor: Editor, issues: ReviewIssue[]) => dispatch(editor, { issues });

/** Shows edits as changes in the text, and scrolls to the first one unless `reveal` is false. */
export const proposeEdits = (editor: Editor, edits: ProposedEdit[], reveal = true) =>
    dispatch(editor, { propose: edits, ...(reveal && { active: null, current: null, reveal }) });

/** Takes edits back that are no longer proposed. */
export const withdrawEdits = (editor: Editor, ids: string[]) => dispatch(editor, { settled: ids });

/** The changes still waiting for some edits, each with one edit of its line. */
export const changesFor = (changes: Change[], ids: string[]): Change[] =>
    changes.flatMap((change) =>
        change.edits.filter(({ id }) => ids.includes(id)).map((edit) => ({ ...change, edits: [edit] })),
    );

export function hoverIssue(editor: Editor, id: string | null) {
    if (reviewOf(editor.state).hovered !== id) dispatch(editor, { hovered: id });
}

/** Opens an issue, or closes the open one. It comes into view with its card, unless it was opened in the text. */
export const openIssue = (editor: Editor, id: string | null) =>
    dispatch(editor, { active: id, ...(id && { reveal: true }) });

/** To the next issue, or the previous one, from the active one or else from the caret, round and round. */
export function stepIssue(editor: Editor, step: 1 | -1) {
    const { open, active } = reviewOf(editor.state);
    if (!open.length) return false;
    const caret = editor.state.selection.from;
    const at = open.findIndex(({ id }) => id === active);
    const after = open.findIndex(({ from }) => from > caret);
    const before = open.findLastIndex(({ to }) => to < caret);
    const next = at >= 0 ? at + step : step > 0 ? Math.max(after, 0) : before;
    openIssue(editor, open.at(next % open.length)!.id);
    return true;
}

/** The issue to go to once this one is settled. */
const following = (open: OpenIssue[], id: string) => {
    const at = open.findIndex((issue) => issue.id === id);
    return (open[at + 1] ?? open[at - 1])?.id ?? null;
};

/** Puts the issue's fix in the text, as one step to undo, and opens the next issue. */
export function acceptIssue(editor: Editor, id: string) {
    const { open } = reviewOf(editor.state);
    const issue = open.find((item) => item.id === id);
    if (!issue || issue.suggestion === null) return;
    const { tr } = editor.state;
    let fresh: Range | undefined;
    if (issue.quote) fresh = replacePassage(tr, issue, issue.suggestion);
    else {
        const at = endOfSection(tr.doc, issue.section);
        if (at === undefined) return;
        const content = contentOf(editor.schema, editor.markdown!.parse(issue.suggestion));
        tr.insert(at, content);
        fresh = { from: at, to: at + content.size };
    }
    const next = following(open, id);
    editor.view.dispatch(
        tr.setMeta(key, {
            fresh: fresh ? [fresh] : [],
            active: next,
            ...(next && { reveal: true }),
        } satisfies Action),
    );
}

/** Opens the next issue before this one goes; taking it out of the list is the caller's. */
export function leaveIssue(editor: Editor, id: string) {
    const next = following(reviewOf(editor.state).open, id);
    dispatch(editor, { active: next, ...(next && { reveal: true }) });
}

/** Puts an image in the place of another, at the size that one had. */
function swapImage(tr: Transaction, at: number, added: Fragment) {
    added.descendants(({ type, attrs: { src, alt } }) => {
        if (type.name === "image") tr.setNodeMarkup(at, null, { ...tr.doc.nodeAt(at)!.attrs, src, alt });
    });
}

/** Applies every edit of these changes as one step to undo; returns the edits' ids. */
export function acceptChanges(editor: Editor, changes: Change[]): string[] {
    const { tr } = editor.state;
    const fresh: Range[] = [];
    const edits = changes.flatMap((change) => change.edits.map((edit) => ({ edit, added: change.added })));
    edits.sort((a, b) => b.edit.from - a.edit.from);
    for (const { edit, added } of edits) {
        const size = tr.doc.content.size;
        let range: Range | undefined;
        if (added && edit.image) {
            swapImage(tr, edit.from, added);
            range = { from: edit.from, to: edit.to };
        } else if (edit.blocks) {
            if (added) {
                tr.replaceWith(edit.from, edit.to, added);
                range = { from: edit.from, to: edit.from + added.size };
            } else tr.delete(edit.from, edit.to);
        } else if (added) {
            tr.insert(edit.from, added);
            range = { from: edit.from, to: edit.from + added.size };
        } else range = replacePassage(tr, edit, edit.after);
        // Those already placed stand further down and move with what this one adds or removes.
        const moved = tr.doc.content.size - size;
        for (const item of fresh) {
            item.from += moved;
            item.to += moved;
        }
        if (range) fresh.push(range);
    }
    const settled = edits.map(({ edit }) => edit.id);
    editor.view.dispatch(
        tr.setMeta(key, {
            settled,
            fresh,
            active: null,
            current: changeAfter(editor, changes),
            reveal: true,
        } satisfies Action),
    );
    return settled;
}

export function rejectChanges(editor: Editor, changes: Change[]): string[] {
    const settled = changes.flatMap((change) => change.edits.map(({ id }) => id));
    dispatch(editor, { settled, active: null, current: changeAfter(editor, changes), reveal: true });
    return settled;
}

/** The first change left after these, or the first of all. */
function changeAfter(editor: Editor, settled: Change[]) {
    const { changes } = reviewOf(editor.state);
    const last = changes.findIndex(({ id }) => id === settled.at(-1)?.id);
    return changes[last + 1]?.id ?? null;
}

export function stepChange(editor: Editor, step: 1 | -1) {
    const { changes, current } = reviewOf(editor.state);
    const at = changes.findIndex(({ id }) => id === current);
    const next = changes.at((at + step) % changes.length);
    if (next) dispatch(editor, { active: null, current: next.id, reveal: true });
}

export const goToChange = (editor: Editor, id: string) =>
    dispatch(editor, { active: null, current: id, reveal: true });
