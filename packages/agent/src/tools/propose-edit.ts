import { Type } from "typebox";
import { defineTool } from "@earendil-works/pi-coding-agent";
import type { ProposedEdit } from "@ouvrage/shared";
import {
    blocksOf,
    findSections,
    headingText,
    locate,
    plain,
    sectionsOf,
    type Block,
    type Section,
} from "../sections.js";

import type { ListedIssue } from "./issues.js";

export type EditProposal = Pick<
    ProposedEdit,
    "section" | "before" | "after" | "image" | "blocks" | "settles"
>;

const settlesSchema = Type.Array(Type.String(), {
    description:
        "The ids of the open issues that are settled once this is accepted, from the list: the change must answer what each one says. Empty for a change that only touches the same words.",
});

function settled(issues: ListedIssue[], named: string[] = []): Pick<EditProposal, "settles"> {
    const unknown = named.filter((id) => !issues.some((issue) => issue.id === id && !issue.dismissed));
    if (unknown.length) throw new Error(`No open issue is called ${unknown.join(", ")}.`);
    return named.length ? { settles: named } : {};
}

const numberOf = (heading: string) => /^(\d+(?:\.\d+)*)[.)]?\s/.exec(heading)?.[1];

/** The number of a heading to add that another one has. */
function clash(added: string, sections: Section[]): string | undefined {
    const taken = new Set(sections.map(({ heading }) => numberOf(heading)));
    return sectionsOf(added)
        .map(({ heading }) => numberOf(heading))
        .find((number) => number && taken.has(number));
}

const named = (sections: Section[], given: string) => {
    const found = findSections(sections, given);
    if (!found.length)
        throw new Error(
            `No heading reads "${headingText(given)}". The headings are: ${sections.map((item) => item.heading).join("; ")}.`,
        );
    return found;
};

/** What only whole blocks can hold. */
const STRUCTURE = /\n\s*\S|<br|^\s*\|/;

/** Whether the words stand in one place only, or are one whole line: the app takes that one first. */
function isOnePlace(lines: string[], words: string) {
    const whole = lines.filter((line) => line === words).length;
    if (whole) return whole === 1;
    return lines.reduce((count, line) => count + line.split(words).length - 1, 0) === 1;
}

/** Proposals are only collected: a person accepts or rejects each one. `settle` checks the tags of what is added. */
export const proposeEditTool = (
    markdown: string,
    edits: EditProposal[],
    settle: (markdown: string) => string = (text) => text,
    issues: ListedIssue[] = [],
) => {
    const sections = sectionsOf(markdown);
    return defineTool({
        name: "propose_edit",
        label: "Propose edit",
        description:
            "Propose one change to the document. People see it as a diff and accept or reject it. Call it once per passage.",
        parameters: Type.Object({
            section: Type.String({ description: "The heading the passage comes under, as it is written." }),
            before: Type.String({
                description:
                    "The passage to replace, copied word for word without Markdown marks, inside one paragraph, list item or table cell. Empty to add something at the end of the section.",
            }),
            after: Type.String({
                description:
                    "What goes in its place, as plain text; empty to delete the passage. When `before` is empty, the Markdown to add.",
            }),
            settles: settlesSchema,
        }),
        execute: async (_, given) => {
            const found = named(sections, given.section);
            const { heading } = found[0]!;
            const taken = given.before.trim() ? undefined : clash(given.after, sections);
            if (taken)
                throw new Error(
                    `There is a section ${taken} already. New sections go at the end of the document: add them under "${sections.at(-1)!.heading}", with the numbers that follow.`,
                );
            const quoted = plain(given.before);
            if (quoted && STRUCTURE.test(given.after.trim()))
                throw new Error(
                    "The new text goes inside one line, so it can't hold several lines, items or a table. Use replace_blocks to turn a whole paragraph, list or table into something else.",
                );
            const after = quoted ? plain(given.after) : settle(given.after.trim());
            if (quoted === after) throw new Error("This changes nothing.");
            const before =
                quoted &&
                (found.map(({ lines }) => locate(lines, quoted)).find((own) => own !== null) ??
                    locate([heading], quoted) ??
                    undefined);
            if (before === undefined)
                throw new Error(
                    `"${quoted}" isn't in "${heading}" word for word within one paragraph, list item or cell. Copy it exactly.`,
                );
            const lines = found.find(({ lines }) => locate(lines, before) !== null)?.lines;
            if (before && lines && !isOnePlace(lines, before))
                throw new Error(
                    `"${before}" stands more than once in "${heading}". Quote more of its line, name the subsection it is in, or use replace_blocks for the whole list or table.`,
                );
            if (before && edits.some((edit) => edit.section === heading && edit.before === before))
                throw new Error("You already proposed a change to this passage.");
            edits.push({ section: heading, before, after, ...settled(issues, given.settles) });
            return {
                content: [{ type: "text" as const, text: "Proposed." }],
                details: { edits: edits.length },
            };
        },
    });
};

/** For what doesn't fit in a line: a list that becomes a table, items or rows to add in the middle, several paragraphs. */
export const replaceBlocksTool = (
    markdown: string,
    edits: EditProposal[],
    settle: (markdown: string) => string = (text) => text,
    issues: ListedIssue[] = [],
) =>
    defineTool({
        name: "replace_blocks",
        label: "Replace blocks",
        description:
            "Propose to put new Markdown in the place of whole paragraphs, a whole list or a whole table: to turn a list into a table, add rows or items in the middle, or restructure. For a few words, use propose_edit.",
        parameters: Type.Object({
            section: Type.String({ description: "The heading they come under, as it is written." }),
            first: Type.String({
                description:
                    "Their first line (a paragraph, the first item, the table's first cell), copied word for word without Markdown marks.",
            }),
            last: Type.String({
                description:
                    "Their last line (a paragraph, the last item, the table's last cell), copied the same way.",
            }),
            after: Type.String({
                description:
                    "The Markdown that takes their place, with everything that stays, its links and bold included. Empty to delete them.",
            }),
            settles: settlesSchema,
        }),
        execute: async (_, given) => {
            const { heading } = named(sectionsOf(markdown), given.section)[0]!;
            const blocks = blocksOf(markdown, heading);
            const [first, last] = [plain(given.first), plain(given.last)];
            const start = blocks.findIndex(({ lines }) => locate(lines.slice(0, 1), first) !== null);
            const end = blocks.findIndex(
                ({ lines }, at) => at >= start && locate(lines.slice(-1), last) !== null,
            );
            const edges = ({ lines }: Block) => `"${lines[0]}" to "${lines.at(-1)}"`;
            if (!first || !last || start < 0 || end < 0)
                throw new Error(
                    `Only whole blocks can be replaced. Those of "${heading}" go from ${blocks
                        .filter(({ type }) => type !== "other")
                        .map(edges)
                        .join("; from ")}.`,
                );
            const replaced = blocks.slice(start, end + 1);
            if (
                replaced.some(
                    ({ type, lines }) => type === "other" || lines.some((line) => line.includes("\ufffc")),
                )
            )
                throw new Error(
                    "A heading, an image or a callout stands between them: replace what is around it.",
                );
            const before = replaced.flatMap(({ lines }) => lines).join("\n");
            if (edits.some((edit) => edit.section === heading && edit.before && before.includes(edit.before)))
                throw new Error("You already proposed a change in there.");
            edits.push({
                section: heading,
                before,
                after: settle(given.after.trim()),
                blocks: true,
                ...settled(issues, given.settles),
            });
            return {
                content: [{ type: "text" as const, text: "Proposed." }],
                details: { edits: edits.length },
            };
        },
    });
