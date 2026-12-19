import { EditedSection, plain, type FoundIssue } from "@ouvrage/agent";
import type { Locale, ReviewIssue } from "@ouvrage/shared";

type Section = {
    heading: string;
    level: number;
    /** Every line under it as it is read, down to the next heading of its level or higher. */
    lines: string[];
    /** It has text of its own, before any heading inside it. */
    written: boolean;
};

/** A document's words, without its Markdown: each line is a paragraph, a list item or a table cell. */
export type DocumentText = { sections: Section[]; lines: string[] };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
const squeeze = (text: string) =>
    text
        .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => ENTITIES[name]!)
        .replace(/\s+/g, " ")
        .trim();

const FENCE = /^\s*(?:```|~~~)/;
/** What says something about a table, never words of the document. */
const COMMENT = /^\s*<!--.*-->\s*$/;
/** A line that starts something new rather than going on with the paragraph before. */
const STARTS = /^\s*(?:#{1,6}\s|[-*+]\s|\d+[.)]\s|>|\||(?:[-*_]\s*){3,}$)/;

export function readText(markdown: string): DocumentText {
    const sections: Section[] = [];
    const lines: string[] = [];
    let open: Section[] = [];
    const add = (line: string) => {
        if (!line) return;
        lines.push(line);
        for (const section of open) section.lines.push(line);
    };
    let paragraph: string[] = [];
    const flush = () => {
        if (!paragraph.length) return;
        const whole = paragraph.join(" ");
        // Each line of a cell is read by itself, like a paragraph.
        const cells = whole.trimStart().startsWith("|")
            ? whole.split(/(?<!\\)\|/).flatMap((cell) => cell.split(/<br\s*\/?>/i))
            : [whole];
        const read = cells.map((cell) => squeeze(plain(cell))).filter((cell) => /[^-:\s]/.test(cell));
        if (read.length && open.length) open.at(-1)!.written = true;
        read.forEach(add);
        paragraph = [];
    };
    let fenced = false;
    for (const line of markdown.split("\n")) {
        if (FENCE.test(line)) {
            flush();
            fenced = !fenced;
            continue;
        }
        if (fenced) {
            add(squeeze(line));
            continue;
        }
        if (!line.trim() || STARTS.test(line) || COMMENT.test(line)) flush();
        if (COMMENT.test(line)) continue;
        const level = /^(#{1,6})\s/.exec(line)?.[1]!.length;
        if (level) {
            const heading = squeeze(plain(line));
            open = open.filter((section) => section.level < level);
            add(heading);
            const section = { heading, level, lines: [], written: false };
            open.push(section);
            sections.push(section);
        } else if (line.trim()) paragraph.push(line.replace(/\\$/, ""));
    }
    flush();
    return { sections, lines };
}

/** Each heading with the text right under it, down to the next heading. */
function partsOf(markdown: string) {
    const parts: { heading: string; text: string }[] = [{ heading: "", text: "" }];
    let fenced = false;
    for (const line of markdown.split("\n")) {
        if (FENCE.test(line)) fenced = !fenced;
        if (!fenced && /^#{1,6}\s/.test(line)) parts.push({ heading: squeeze(plain(line)), text: "" });
        else if (line.trim()) parts.at(-1)!.text += `${line.trim()}\n`;
    }
    return parts;
}

/** What changed since `before` right under each heading. */
export function editedSince(before: string, now: string): EditedSection[] {
    const [old, parts] = [partsOf(before), partsOf(now)];
    const same = new Set(parts.map(({ heading, text }) => `${heading}\n${text}`));
    const was = new Map(old.map(({ heading, text }) => [heading, text]));
    const known = new Set(old.map(({ heading, text }) => `${heading}\n${text}`));
    const there = new Set(parts.map(({ heading }) => heading));
    return [
        ...parts
            .filter(({ heading, text }) => !known.has(`${heading}\n${text}`))
            .map(({ heading, text }) => ({ heading, before: was.get(heading) ?? null, now: text })),
        ...old
            .filter(({ heading, text }) => !there.has(heading) && !same.has(`${heading}\n${text}`))
            .map(({ heading, text }) => ({ heading, before: text, now: null })),
    ];
}

/**
 * The same when only that has to be read again. Null when the whole has to: never read, or a good part of it
 * rewritten.
 */
export function changedSections(before: string | null, now: string): EditedSection[] | null {
    if (before === null) return null;
    const changed = editedSince(before, now);
    const most = Math.max(2, partsOf(now).length / 2);
    return !changed.length || changed.length > most || changed.some(({ heading }) => !heading)
        ? null
        : changed;
}

const sectionOf = ({ sections }: DocumentText, title: string) =>
    sections.find(({ heading }) => heading === squeeze(title));

const holds = (lines: string[], quote: string) => {
    const words = squeeze(quote);
    return lines.some((line) => line.includes(words));
};

/**
 * Whether what an issue is about is still in the text: its passage, under its heading or anywhere if no heading
 * reads like that any more; or, for something absent, the heading of a section where the suggestion wasn't added.
 * The editor places issues by the same rule (`placeOf` in its `review.ts`).
 */
export function stands(text: DocumentText, issue: Pick<ReviewIssue, "section" | "quote" | "suggestion">) {
    const section = sectionOf(text, issue.section);
    if (issue.quote) return holds(section?.lines ?? text.lines, issue.quote);
    if (!section) return false;
    const added = issue.suggestion ? readText(issue.suggestion).lines : [];
    return !added.length || !added.every((line) => section.lines.includes(line));
}

/** The one place that says which issues are open: nobody dismissed them, and they still stand in the text. */
export const openIn = <Issue extends ReviewIssue>(markdown: string, issues: Issue[]): Issue[] => {
    const left = issues.filter(({ dismissed }) => !dismissed);
    if (!left.length) return [];
    const text = readText(markdown);
    return left.filter((issue) => stands(text, issue));
};

const wordsOf = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);

/** How many of their words two texts share, from 0 to 1. */
function likeness(a: string, b: string) {
    const [first, second] = [wordsOf(a), wordsOf(b)];
    const shared = [...first].filter((word) => second.has(word)).length;
    return first.size + second.size ? (2 * shared) / (first.size + second.size) : 0;
}

/** A passage that was edited and is still the same one. */
const SAME_PASSAGE = 0.6;
/** Two wordings of the same finding. */
const SAME_FINDING = 0.4;

const saying = ({ summary, suggestion }: Pick<ReviewIssue, "summary" | "suggestion">) =>
    `${summary} ${suggestion ?? ""}`;

/** How surely `found` is the stored issue again; 0 when it isn't. */
function sameness(text: DocumentText, stored: ReviewIssue, found: FoundIssue): number {
    const moved = !sectionOf(text, stored.section);
    if (!moved && squeeze(stored.section) !== squeeze(found.section)) return 0;
    if (stored.quote && found.quote) {
        const [before, now] = [squeeze(stored.quote), squeeze(found.quote)];
        if (before === now) return 2;
        if (stored.category !== found.category) return 0;
        if (before.includes(now) || now.includes(before)) return 1;
        const like = likeness(before, now);
        return !stands(text, stored) && like >= SAME_PASSAGE ? like : 0;
    }
    if (stored.quote || found.quote || stored.category !== found.category) return 0;
    const like = likeness(saying(stored), saying(found));
    // Something else absent from the same section is a new finding for whoever dismissed the first.
    return like >= SAME_FINDING ? like : stored.dismissed ? 0 : 0.01;
}

/** What a review changes in the issues kept for a document. */
export type Reconciled = {
    added: FoundIssue[];
    /** Found again about a passage that reads differently now: the issue stays, with the new wording. */
    changed: { id: string; issue: FoundIssue }[];
    gone: string[];
};

/**
 * Sets what the review found against the issues there are, for the text as it stands now. `others` gives the
 * project's other documents by id. An issue found again stays as it was worded, dismissed or not. One whose passage
 * is gone stays stored: it counts as caught, and comes back if the passage does. What isn't found again stays, unless
 * the agent `cleared` it or it is a contradiction whose other side is gone.
 */
export function reconcile({
    text,
    stored,
    found,
    cleared,
    others,
}: {
    text: DocumentText;
    stored: ReviewIssue[];
    found: FoundIssue[];
    cleared: string[];
    others: Map<string, DocumentText>;
}): Reconciled {
    const result: Reconciled = { added: [], changed: [], gone: [] };
    const left = new Set(stored);
    const contradicts = ({ against }: Pick<ReviewIssue, "against">) => {
        const other = against && others.get(against.document.id);
        return Boolean(other && stands(other, { ...against, suggestion: null }));
    };
    for (const issue of found) {
        if (!stands(text, issue)) continue;
        const [match] = [...left]
            .map((item) => ({ item, like: sameness(text, item, issue) }))
            .filter(({ like }) => like > 0)
            .sort((a, b) => b.like - a.like);
        if (!match) {
            const again = result.added.some(
                (item) => sameness(text, { ...item, id: "", dismissed: true }, issue) > 0,
            );
            if (!again)
                result.added.push(issue.against && !contradicts(issue) ? { ...issue, against: null } : issue);
            continue;
        }
        left.delete(match.item);
        const lapsed = !stands(text, match.item) || (match.item.against && !contradicts(match.item));
        if (lapsed || match.like < SAME_FINDING) result.changed.push({ id: match.item.id, issue });
    }
    for (const issue of left) {
        const outlived = cleared.includes(issue.id) || (issue.against && !contradicts(issue));
        if (!issue.dismissed && outlived && stands(text, issue)) result.gone.push(issue.id);
    }
    return result;
}

/**
 * A document's score, from 0 to 1: the share of its written sections without an open issue. Every issue weighs the
 * same, and several in one section count once.
 */
export function scoreOf(markdown: string, open: Pick<ReviewIssue, "section">[]) {
    const written = readText(markdown).sections.filter((section) => section.written).length;
    const troubled = new Set(open.map(({ section }) => squeeze(section))).size;
    return 1 - troubled / Math.max(written, troubled, 1);
}

const OBLIGATION =
    /(?<!\p{L})(?:must|shall|(?:is|are) required to|(?:has|have) to|doit|doivent|devra|devront|(?:est|sont) tenue?s?)(?!\p{L})/iu;
const NUMBERED = /^[A-Z]{2,6}-\d+/;

/** A requirement is a sentence that obliges somebody, or a line with a number of its own such as "REQ-12". */
export const requirementsIn = (markdown: string) =>
    readText(markdown).lines.reduce((total, line) => {
        const obliging = line.split(/(?<=[.!?;])\s+/).filter((sentence) => OBLIGATION.test(sentence)).length;
        return total + (obliging || Number(NUMBERED.test(line)));
    }, 0);

const FRENCH = /(?<!\p{L})(?:le|la|les|des|du|une|est|et|pour|dans|par|sur|au|aux)(?!\p{L})/giu;
const ENGLISH = /(?<!\p{L})(?:the|of|and|is|are|to|in|for|by|with|on|from)(?!\p{L})/giu;

/** The language a document is written in, by its small words. */
export const languageOf = (markdown: string): Locale =>
    (markdown.match(FRENCH)?.length ?? 0) > (markdown.match(ENGLISH)?.length ?? 0) ? "fr" : "en";
