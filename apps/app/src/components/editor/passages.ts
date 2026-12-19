import type { Node, Schema } from "@tiptap/pm/model";
import type { Transaction } from "@tiptap/pm/state";
import { diffWords } from "./diff";

/** A stretch of the document, as ProseMirror positions. */
export type Range = { from: number; to: number };

/** Anything in a line that isn't text counts for one character, as it does in positions. */
export const textOf = (block: Node) =>
    block.textBetween(0, block.content.size, undefined, ({ type }) =>
        type.name === "hardBreak" ? " " : "\ufffc",
    );

type Section = { heading: Range; body: Range };

/** The section under a heading, up to the next heading of its level or higher. */
function findSection(doc: Node, title: string): Section | undefined {
    let found: (Section & { level: number }) | undefined;
    let ended = false;
    doc.forEach((node, offset) => {
        if (ended || node.type.name !== "heading") return;
        if (found) {
            if (node.attrs.level > found.level) return;
            found.body.to = offset;
            ended = true;
        } else if (textOf(node).trim() === title.trim()) {
            const from = offset + node.nodeSize;
            found = {
                heading: { from: offset + 1, to: from - 1 },
                body: { from, to: doc.content.size },
                level: node.attrs.level,
            };
        }
    });
    return found;
}

/**
 * Where `quote` stands under the heading `section`, or anywhere if no heading reads like that any more or none is
 * given. A line it is the whole of comes before one that only holds it.
 */
export function findPassage(doc: Node, section: string, quote: string): Range | undefined {
    const { from, to } = (section && findSection(doc, section)?.body) || { from: 0, to: doc.content.size };
    let found: Range | undefined;
    let whole = false;
    doc.nodesBetween(from, to, (node, position) => {
        if (whole) return false;
        if (!node.isTextblock) return true;
        const text = textOf(node);
        whole = text === quote;
        const at = whole || !found ? text.indexOf(quote) : -1;
        if (at >= 0) found = { from: position + 1 + at, to: position + 1 + at + quote.length };
        return false;
    });
    return found;
}

/** The same in the heading itself. */
export function findInHeading(doc: Node, section: string, quote: string): Range | undefined {
    const heading = findHeading(doc, section);
    const at = heading ? textOf(doc.resolve(heading.from).parent).indexOf(quote) : -1;
    return at < 0 ? undefined : { from: heading!.from + at, to: heading!.from + at + quote.length };
}

const unspaced = (text: string) => text.replace(/\s+/g, "");

/** The blocks of a section that hold these lines and nothing else. */
export function findBlocks(doc: Node, section: string, lines: string): Range | undefined {
    const { from, to } = (section && findSection(doc, section)?.body) || { from: 0, to: doc.content.size };
    const wanted = unspaced(lines);
    const blocks: (Range & { text: string })[] = [];
    doc.forEach((node, offset) => {
        if (offset < from || offset >= to) return;
        let text = "";
        node.descendants((inner) => {
            if (inner.isTextblock) text += textOf(inner);
            return !inner.isTextblock;
        });
        blocks.push({
            from: offset,
            to: offset + node.nodeSize,
            text: unspaced(node.isTextblock ? textOf(node) : text),
        });
    });
    for (const [at, block] of blocks.entries()) {
        let held = "";
        for (const next of blocks.slice(at)) {
            held += next.text;
            if (held === wanted) return { from: block.from, to: next.to };
            if (!wanted.startsWith(held) || !block.text) break;
        }
    }
}

export const findHeading = (doc: Node, title: string) => findSection(doc, title)?.heading;

function saysSomething(block: Node) {
    let image = false;
    block.descendants(({ type }) => void (image ||= type.name === "image"));
    return image || block.textContent.trim() !== "";
}

/** Where the image with this address stands. */
export function findImage(doc: Node, address: string): Range | undefined {
    let found: Range | undefined;
    doc.descendants(({ type, attrs }, position) => {
        if (type.name === "image" && attrs.src === address) found ??= { from: position, to: position + 1 };
        return !found;
    });
    return found;
}

/** Where something added to a section goes: after its last line that isn't empty. */
export function endOfSection(doc: Node, title: string): number | undefined {
    const section = findSection(doc, title);
    if (!section) return;
    let end = section.body.from;
    doc.forEach((node, offset) => {
        if (offset >= section.body.from && offset < section.body.to && saysSomething(node))
            end = offset + node.nodeSize;
    });
    return end;
}

export const sectionContains = (doc: Node, title: string, text: string) => {
    const body = findSection(doc, title)?.body;
    return body !== undefined && doc.textBetween(body.from, body.to, "\n").includes(text);
};

/** The text of the heading a position comes under, empty above the first one. */
export function headingAt(doc: Node, position: number): string {
    let title = "";
    doc.forEach((node, offset) => {
        if (offset < position && node.type.name === "heading") title = textOf(node);
    });
    return title;
}

/** The line a position is in: a paragraph, a heading, a list item's or a cell's text. */
export function lineAt(doc: Node, position: number) {
    const $position = doc.resolve(position);
    let depth = $position.depth;
    while (depth > 0 && !$position.node(depth).isTextblock) depth--;
    if (!depth) return;
    const node = $position.node(depth);
    return {
        node,
        text: textOf(node),
        start: $position.start(depth),
        before: $position.before(depth),
        after: $position.after(depth),
    };
}

/**
 * Puts `text` in a passage's place. The words both have keep their formatting and links. Without text the passage goes, along with a
 * space it leaves behind, or its whole line when nothing else is on it. Returns where the new text stands.
 */
export function replacePassage(tr: Transaction, { from, to }: Range, text: string): Range | undefined {
    if (text) {
        const $from = tr.doc.resolve(from);
        const start = from - $from.parentOffset;
        let at = from;
        const steps: (Range & { text: string })[] = [];
        for (const part of diffWords(textOf($from.parent).slice(from - start, to - start), text)) {
            const last = steps.at(-1);
            if (part.type === "added") {
                if (last?.to === at && !last.text) last.text = part.text;
                else steps.push({ from: at, to: at, text: part.text });
                continue;
            }
            if (part.type === "removed") steps.push({ from: at, to: at + part.text.length, text: "" });
            at += part.text.length;
        }
        for (const step of steps.reverse()) {
            if (!step.text) tr.delete(step.from, step.to);
            else if (step.from < step.to) tr.insertText(step.text, step.from, step.to);
            else tr.insert(step.from, tr.doc.type.schema.text(step.text, marksAt(tr.doc, step.from)));
        }
        return { from, to: from + text.length };
    }
    const $from = tr.doc.resolve(from);
    if (from === $from.start() && to === $from.end()) {
        let { depth } = $from;
        const inCell = () => $from.node(depth - 1).type.spec.tableRole !== undefined;
        while (depth > 1 && $from.node(depth - 1).childCount === 1 && !inCell()) depth--;
        if (depth > 0 && !inCell()) tr.delete($from.before(depth), $from.after(depth));
        else tr.delete(from, to);
        return;
    }
    const line = textOf($from.parent);
    const start = from - $from.start();
    const end = to - $from.start();
    const loose = line[start - 1] === " " && (end === line.length || line[end] === " ");
    tr.delete(loose ? from - 1 : from, to);
}

/** The formatting of words added between others: what both sides have, or the whole line at its ends. */
function marksAt(doc: Node, position: number) {
    const { nodeBefore, nodeAfter, parent } = doc.resolve(position);
    const around = nodeBefore && nodeAfter ? [nodeBefore, nodeAfter] : parent.children;
    return (around[0]?.marks ?? []).filter((mark) => around.every(({ marks }) => mark.isInSet(marks)));
}

export const contentOf = (schema: Schema, json: unknown) => schema.nodeFromJSON(json).content;
