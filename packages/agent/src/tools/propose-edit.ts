import { Type } from "typebox";
import { defineTool } from "@earendil-works/pi-coding-agent";
import type { ProposedEdit } from "@ouvrage/shared";
import { findSections, headingText, locate, plain, sectionsOf, type Section } from "../sections.js";

export type EditProposal = Pick<ProposedEdit, "section" | "before" | "after" | "image">;

const numberOf = (heading: string) => /^(\d+(?:\.\d+)*)[.)]?\s/.exec(heading)?.[1];

/** The number of a heading to add that another one has. */
function clash(added: string, sections: Section[]): string | undefined {
    const taken = new Set(sections.map(({ heading }) => numberOf(heading)));
    return sectionsOf(added)
        .map(({ heading }) => numberOf(heading))
        .find((number) => number && taken.has(number));
}

/** Proposals are only collected: a person accepts or rejects each one. `settle` checks the tags of what is added. */
export const proposeEditTool = (
    markdown: string,
    edits: EditProposal[],
    settle: (markdown: string) => string = (text) => text,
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
        }),
        execute: async (_, given) => {
            const found = findSections(sections, given.section);
            if (!found.length)
                throw new Error(
                    `No heading reads "${headingText(given.section)}". The headings are: ${sections.map((item) => item.heading).join("; ")}.`,
                );
            const { heading } = found[0]!;
            const taken = given.before.trim() ? undefined : clash(given.after, sections);
            if (taken)
                throw new Error(
                    `There is a section ${taken} already. New sections go at the end of the document: add them under "${sections.at(-1)!.heading}", with the numbers that follow.`,
                );
            const quoted = plain(given.before);
            const after = quoted ? plain(given.after) : settle(given.after.trim());
            if (quoted === after) throw new Error("This changes nothing.");
            const before =
                quoted && found.map(({ lines }) => locate(lines, quoted)).find((own) => own !== null);
            if (before === undefined)
                throw new Error(
                    `"${quoted}" isn't in "${heading}" word for word within one paragraph, list item or cell. Copy it exactly.`,
                );
            if (before && edits.some((edit) => edit.section === heading && edit.before === before))
                throw new Error("You already proposed a change to this passage.");
            edits.push({ section: heading, before, after });
            return {
                content: [{ type: "text" as const, text: "Proposed." }],
                details: { edits: edits.length },
            };
        },
    });
};
