import { defineTool } from "@earendil-works/pi-coding-agent";
import { FINDING_TYPES, type ComparedPassage, type Comparison, type Finding } from "@ouvrage/shared";
import { Type } from "typebox";
import { said, trimKeys, withoutNulls, type LookUp } from "../library-tools.js";
import { findSections, locate, plain, sectionsOf, type Section } from "../sections.js";

const FINDINGS_MAX = 20;
const SUMMARY_MAX = 300;
const REFUSALS_MAX = 3;

export const COMPARE_RULES = `To compare this document with others, read each of them whole first (every part), then call compare_documents once with all you found. Then say in the reply, in two or three sentences, what matters most and which text should give way; the list is shown under it, so don't repeat it.
- contradiction: both say something on the same thing and can't both be true: dates, figures, names, who does what.
- overlap: the same requirement stands in both, so that changing one leaves the other wrong.
- gap: one settles something the other should say and doesn't.
Different subjects, levels of detail or wordings aren't findings.`;

const passage = (what: string) =>
    Type.Optional(
        Type.Object(
            {
                section: Type.String({ description: "The heading it comes under, as it is written." }),
                quote: Type.String({
                    description:
                        "The shortest words that show it, copied exactly from one paragraph, item or cell.",
                }),
            },
            { description: what },
        ),
    );

type Given = {
    type: string;
    summary: string;
    here?: ComparedPassage;
    address?: string;
    there?: ComparedPassage;
};

function standing(sections: Section[], given: ComparedPassage, where: string): ComparedPassage {
    const quote = plain(given.quote);
    const named = findSections(sections, given.section);
    // Models name the chapter as often as the section: the words are what counts.
    for (const { heading, lines } of [...named, ...sections.toReversed()]) {
        const found = locate(lines, quote);
        if (found) return { section: heading, quote: found };
    }
    throw new Error(`"${quote}" isn't in ${where} word for word`);
}

/** What a comparison found, each passage checked to be in its document. */
export function compareTool(markdown: string, look: LookUp, keep: (comparison: Comparison) => void) {
    const own = sectionsOf(markdown);
    let refusals = 0;
    return defineTool({
        name: "compare_documents",
        label: "Compare documents",
        description: "Give everything found between this document and others, once they were read.",
        parameters: Type.Object({
            documents: Type.Array(Type.String(), {
                description: "The addresses of the others, all of them, even where nothing was found.",
            }),
            findings: Type.Array(
                Type.Object({
                    type: Type.String({ description: FINDING_TYPES.join(", ") }),
                    summary: Type.String({ description: "One sentence that says both sides." }),
                    here: passage("In this document; left out when it is the one that lacks it."),
                    address: Type.Optional(Type.String({ description: "The other document's address." })),
                    there: passage("In the other document; left out when it is the one that lacks it."),
                }),
            ),
        }),
        prepareArguments: (given) => withoutNulls(trimKeys(given)),
        execute: async (_, given) => {
            const others = new Map<string, { id: string; sections: Section[] }>();
            const compared: Comparison["documents"] = [];
            for (const address of given.documents) {
                const document = await look.documentAt(address);
                if (!document) throw new Error(`There is no document at "${address}".`);
                const text = look.textRead(document.href);
                if (!text) throw new Error(`Read "${document.title}" first: ${document.href}`);
                if (others.has(document.href)) continue;
                others.set(document.href, { id: document.id, sections: sectionsOf(text) });
                const { id, title, kind, project } = document;
                compared.push({ id, title, kind, project });
            }
            if (!compared.length) throw new Error("Give the addresses of the documents compared.");
            const findings: Finding[] = [];
            const wrong: string[] = [];
            for (const [at, finding] of (given.findings as Given[]).slice(0, FINDINGS_MAX).entries())
                try {
                    const type = FINDING_TYPES.find((name) => name === finding.type);
                    if (!type) throw new Error(`type is one of ${FINDING_TYPES.join(", ")}`);
                    const { here, there } = finding;
                    if (type === "gap" ? Boolean(here) === Boolean(there) : !here || !there)
                        throw new Error(
                            type === "gap"
                                ? "a gap has the passage of the document that says it, and not the other"
                                : "it needs a passage of both documents",
                        );
                    const document = finding.address && (await look.documentAt(finding.address));
                    const other = document ? others.get(document.href) : [...others.values()][0];
                    if (there && (!other || (!document && others.size > 1)))
                        throw new Error("`address` must be one of the documents compared");
                    findings.push({
                        type,
                        summary: finding.summary.trim().slice(0, SUMMARY_MAX),
                        here: here ? standing(own, here, "this document") : null,
                        there: there
                            ? { ...standing(other!.sections, there, "the other one"), document: other!.id }
                            : null,
                    });
                } catch (error) {
                    wrong.push(`finding ${at + 1}: ${(error as Error).message}`);
                }
            if (wrong.length && ++refusals < REFUSALS_MAX)
                throw new Error(`${wrong.join("; ")}. Call it again with every finding, corrected.`);
            keep({ documents: compared, findings });
            return said(
                wrong.length
                    ? `Shown, without those that stand nowhere: ${wrong.join("; ")}.`
                    : "The list is shown under your reply.",
            );
        },
    });
}
