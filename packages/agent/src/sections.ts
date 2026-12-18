const unmarked = (markdown: string) =>
    markdown
        // As the editor counts an image: its caption isn't in the text.
        .replace(/!\[(?:\\.|[^\]\\])*\]\([^)]*\)/g, "\ufffc")
        .replace(/\[((?:\\.|[^\]\\])*)\]\([^)]*\)/g, "$1")
        .replace(/\*\*|__|~~|`/g, "")
        .replace(/(^|[^\p{L}\p{N}])[*_](?=\S)|(?<=\S)[*_](?=[^\p{L}\p{N}]|$)/gu, "$1")
        .replace(/\\([\\*_`~[\]#>.()|+-])/g, "$1")
        .trim();

/** A heading keeps its number: people refer to it by that. */
export const headingText = (line: string) => unmarked(line.replace(/^\s*#{1,6}\s+/, ""));

/** The words of a Markdown line as its reader sees them. */
export const plain = (line: string) =>
    /^\s*#{1,6}\s/.test(line)
        ? headingText(line)
        : unmarked(line.replace(/^\s*(?:(?:>|[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)+/, ""));

export type Section = { heading: string; level: number; lines: string[] };

/** The sections of a document, each with every line under it, down to the next heading of its level or higher. */
export function sectionsOf(markdown: string): Section[] {
    const sections: Section[] = [];
    let open: Section[] = [];
    for (const line of markdown.split("\n")) {
        const level = /^(#{1,6})\s/.exec(line)?.[1]!.length;
        if (level) {
            const section = { heading: headingText(line), level, lines: [] };
            open = [...open.filter((item) => item.level < level), section];
            sections.push(section);
            continue;
        }
        const pieces = line.trimStart().startsWith("|") ? line.split(/(?<!\\)\||<br\s*\/?>/) : [line];
        for (const section of open) section.lines.push(...pieces.map(plain));
    }
    return sections;
}

/** One character for one: models write a plain space or apostrophe where the text has a typographic one. */
const even = (text: string) =>
    text
        .replace(/[\u00a0\u202f\u2009\t]/g, " ")
        .replace(/[\u2019\u2018\u02bc]/g, "'")
        .replace(/[\u201c\u201d]/g, '"')
        .replace(/[\u2010\u2011]/g, "-");

/** The words of a line that a quote stands for, exactly as the line has them; null when it isn't there. */
export function locate(lines: string[], quote: string): string | null {
    if (!quote) return null;
    if (lines.some((line) => line.includes(quote))) return quote;
    const wanted = even(quote);
    for (const line of lines) {
        const at = even(line).indexOf(wanted);
        if (at !== -1) return line.slice(at, at + quote.length);
    }
    return null;
}

/** The section named, or the one its number or its words point at without doubt. */
export function findSections(sections: Section[], named: string): Section[] {
    const heading = headingText(named);
    const exact = sections.filter((section) => section.heading === heading);
    if (exact.length) return exact;
    const loose = (text: string) =>
        even(text)
            .replace(/^\d+(?:\.\d+)*\.?\s+/, "")
            .toLowerCase();
    const near = sections.filter((section) => loose(section.heading) === loose(heading));
    return near.length === 1 ? near : [];
}
