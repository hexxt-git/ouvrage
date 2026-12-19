import { defineTool } from "@earendil-works/pi-coding-agent";
import { REVIEW_CATEGORIES, type ReviewCategory } from "@ouvrage/shared";
import { Type } from "typebox";
import type { FoundIssue, ReviewInput, RunOptions } from "./contract.js";
import { KIND_GUIDES, KIND_NAMES } from "./kinds.js";
import { LookUp, said, trimKeys } from "./library-tools.js";
import {
    backgroundText,
    CITE_RULE,
    clip,
    detailsText,
    fenced,
    MATERIAL_RULE,
    PUBLIC_RULE,
    share,
    today,
} from "./material.js";
import { Refused } from "./questions.js";
import { findSections, locate, plain, sectionsOf, type Section } from "./sections.js";
import type { Run } from "./session.js";

const ISSUES_MAX = 10;
const OTHERS_MAX = 240_000;

const SYSTEM_PROMPT = `You review requirement documents in Algeria before they are signed or put out to tender. You read like the lawyer of the other side and like the technician who has to build the thing: you look for what will cost money, delay or a dispute. You report through \`report\`, once.

# What to look for, the costliest first

- contradiction: two passages that can't both hold: figures, dates, durations, quantities, who does what, names. Do the arithmetic: totals of tables, a start plus a duration against an end date, percentages against 100, the same quantity given twice. Compare with the other documents of the project too.
- missing: what this kind of document can't go without and that isn't anywhere in it, or what a rule in the library or of the company requires. Search the whole document before saying that something is missing. ${PUBLIC_RULE}
- ambiguity: words two parties will read differently, with consequences: no figure, no date, nobody in charge, a condition nobody can check, an obligation one can get out of, a right without a limit.
- repetition: the same requirement said twice, when the two can drift apart.

# How to report

- Few: at most ${ISSUES_MAX}, and none when the document is sound. Each must be worth interrupting someone for. No style, spelling, layout or wording that is merely improvable, no general advice, nothing that the document itself marks as still open (a line "To be specified" or "À préciser"), nothing already dismissed or close to it.
- One finding per problem, on the passage to change. If two passages disagree, report the one that is more likely wrong, once.
- quote: the passage copied character for character from the document, without Markdown marks, inside one paragraph, one list item or one table cell. As short as the change allows, but a whole clause or sentence if the suggestion replaces it. Null only when something is absent.
- section: the heading it comes under, as written. For something absent, the heading where it belongs.
- suggestion: the exact text that takes the place of the quote, in the same language and style, that fits in the sentence around it as it is. Plain text. When something is absent, the Markdown to add at the end of the section. It holds no comment, no blank to fill in, no figure or fact of your own: only what the documents, the company's rules or the library give. When only people can decide, null, and the explanation says what they have to decide.
- against: for a contradiction with another document, its address, the heading and the passage, copied the same way. For one inside the document, null, and quote the other side in the explanation.
- summary: what is wrong, under 70 characters, concrete: "Delivery in 4 months, but 6 in the calendar".
- explanation: one to three plain sentences: why it matters here, and the arithmetic or the rule behind it. Cite the passage of the library when a rule comes from it. ${CITE_RULE}
- Write in the language of the document.

Check each finding again before you report it: is it true of the text as written, and would the author agree that it has to be settled?

${MATERIAL_RULE}`;

function reviewPrompt(input: ReviewInput, passages: string, now = new Date()): string {
    const { document, others, dismissed, changed, missing = [] } = input;
    const guide = KIND_GUIDES[document.kind];
    const lengths = share(
        others.map(({ markdown }) => markdown.length),
        OTHERS_MAX,
    );
    return [
        ...backgroundText(input),
        ...(others.length ? ["", "The other documents of the project:"] : []),
        ...others.map(({ id, title, kind, markdown }, index) =>
            fenced("source", clip(markdown, lengths[index]!), { address: id, title, kind: KIND_NAMES[kind] }),
        ),
        ...(passages ? ["", "From the library:", passages] : []),
        "",
        `The document to review, a ${KIND_NAMES[document.kind]} titled "${document.title}":`,
        fenced("document", document.markdown),
        "",
        ...detailsText(document.details),
        `This kind can't go without: ${guide.checks}.`,
        ...(dismissed.length
            ? [
                  "Dismissed by people, not to be found again:",
                  ...dismissed.map(
                      ({ category, section, quote, summary }) =>
                          `- ${category} in "${section}"${quote ? `, on "${quote}"` : ""}: ${summary}`,
                  ),
              ]
            : []),
        ...(changed
            ? [
                  "You have checked this document before. Since then, only the text right under these headings changed:",
                  ...changed.map((heading) => `- ${heading}`),
                  "Report only what is wrong in those passages, or between them and the rest. Everything else was dealt with.",
                  ...(missing.length
                      ? [
                            "Reported as missing before. Report each again if it is still missing:",
                            ...missing.map(({ section, summary }) => `- in "${section}": ${summary}`),
                        ]
                      : []),
                  `Today is ${today(now)}. Read those passages, then call \`report\`.`,
              ]
            : [`Today is ${today(now)}. Read the document twice, then call \`report\`.`]),
    ].join("\n");
}

type Written = {
    category: string;
    section: string;
    quote?: string | null;
    summary: string;
    explanation: string;
    suggestion?: string | null;
    against?: { document: string; section: string; quote: string } | null;
};

const under = (text: string | null | undefined) => text?.trim().toLowerCase() ?? "";

/** The innermost section the passage stands in: a heading also holds those under it. */
const innermost = (sections: Section[], quote: string) =>
    sections.filter(({ lines }) => locate(lines, quote) !== null).at(-1);

/** Findings as the app takes them. `settle` checks the tags of what people will read. */
function settleFinding(
    written: Written,
    input: Pick<ReviewInput, "document" | "others">,
    sections: Section[],
    settle: (markdown: string) => string = (text) => text,
): FoundIssue {
    const category = REVIEW_CATEGORIES.find((own) => own === written.category) as ReviewCategory | undefined;
    if (!category) throw new Refused(`"${written.category}" isn't one of ${REVIEW_CATEGORIES.join(", ")}.`);
    const named = findSections(sections, written.section);
    const quoted = written.quote ? plain(written.quote) : "";
    let quote: string | null = null;
    let section = named[0];
    if (quoted) {
        // The right words under the wrong heading: the place is found from the words.
        const held = named.find(({ lines }) => locate(lines, quoted) !== null) ?? innermost(sections, quoted);
        if (!held)
            throw new Refused(
                `"${quoted}" isn't in the document word for word within one paragraph, list item or cell. Copy it exactly, or quote a shorter part.`,
            );
        section = held;
        quote = locate(held.lines, quoted);
    } else if (category !== "missing")
        throw new Refused(`A finding of "${category}" needs the passage it is about.`);
    if (!section)
        throw new Refused(
            `No heading reads "${written.section}". The headings are: ${sections.map(({ heading }) => heading).join("; ")}.`,
        );
    const given = written.suggestion?.trim() || null;
    const suggestion = given && (quote ? plain(given.replace(/\s*\n\s*/g, " ")) : settle(given));
    if (suggestion && suggestion === quote) throw new Refused("The suggestion is the same as the quote.");
    if (
        suggestion &&
        /\[(?:…|\.\.\.|[^\]]*(?:compléter|préciser|specify|fill)[^\]]*)\](?!\()|_{3,}|\bXX+\b/i.test(
            suggestion,
        )
    )
        throw new Refused(
            "A suggestion goes in as it is: no blank to fill in. Give null when people must decide.",
        );
    let against: FoundIssue["against"] = null;
    if (written.against) {
        const other = input.others.find(({ id }) => id === written.against!.document);
        if (!other)
            throw new Refused(
                `\`against.document\` is the address of another document${input.others.length ? `: ${input.others.map(({ id }) => id).join(", ")}` : ", and there is none"}. For a contradiction inside this one, give null and quote the other side in the explanation.`,
            );
        const theirs = sectionsOf(other.markdown);
        const passage = plain(written.against.quote);
        const held =
            findSections(theirs, written.against.section).find(
                ({ lines }) => locate(lines, passage) !== null,
            ) ?? innermost(theirs, passage);
        if (!held)
            throw new Refused(`"${passage}" isn't in "${other.title}" word for word. Copy it exactly.`);
        against = {
            document: { id: other.id, title: other.title, kind: other.kind },
            section: held.heading,
            quote: locate(held.lines, passage)!,
        };
    }
    const summary = written.summary.trim().replace(/\.$/, "");
    const explanation = settle(written.explanation.trim());
    if (!summary || !explanation) throw new Refused("A finding needs a summary and an explanation.");
    return {
        category,
        quote,
        section: section.heading,
        summary: summary.slice(0, 160),
        explanation,
        suggestion,
        against,
    };
}

/** Whether people already dismissed it, or it is in the list. */
const isKnown = (issue: FoundIssue, known: ReviewInput["dismissed"]) =>
    known.some(
        (own) =>
            under(own.section) === under(issue.section) &&
            (own.quote && issue.quote
                ? own.category === issue.category &&
                  (under(own.quote).includes(under(issue.quote)) ||
                      under(issue.quote).includes(under(own.quote)))
                : !own.quote && !issue.quote && under(own.summary) === under(issue.summary)),
    );

export async function reviewDocument(
    run: Run,
    input: ReviewInput,
    options: RunOptions = {},
): Promise<FoundIssue[]> {
    const { document, dismissed, others } = input;
    const sections = sectionsOf(document.markdown);
    if (!sections.length) return [];
    const look = new LookUp(input, 2, options.signal);
    look.citations.allow(document.markdown);
    const passages = await look.gather(
        [
            `${document.title} ${KIND_GUIDES[document.kind].checks}`,
            ...sections
                .filter(({ level }) => level === 2)
                .slice(0, 12)
                .map(({ heading }) => `${heading.replace(/^[\d.]+\s*/, "")} ${document.title}`),
        ],
        { most: 10, max: 1200 },
    );

    const found: FoundIssue[] = [];
    let reports = 0;
    let reminded = false;
    await run({
        ...options,
        systemPrompt: SYSTEM_PROMPT,
        prompt: reviewPrompt(input, passages),
        thinking: "low",
        maxTokens: input.changed ? 8_000 : 20_000,
        timeoutMs: 240_000,
        maxCalls: 9,
        tools: [
            ...look.tools(),
            defineTool({
                name: "report",
                label: "Report findings",
                description:
                    "Report every finding in one call, the most serious first. An empty list when there is none.",
                prepareArguments: trimKeys,
                parameters: Type.Object({
                    findings: Type.Array(
                        Type.Object({
                            category: Type.String({ description: REVIEW_CATEGORIES.join(", ") }),
                            section: Type.String(),
                            quote: Type.Union([Type.String(), Type.Null()]),
                            summary: Type.String(),
                            explanation: Type.String(),
                            suggestion: Type.Union([Type.String(), Type.Null()]),
                            against: Type.Optional(
                                Type.Union([
                                    Type.Object({
                                        document: Type.String({ description: "Its address." }),
                                        section: Type.String(),
                                        quote: Type.String(),
                                    }),
                                    Type.Null(),
                                ]),
                            ),
                        }),
                    ),
                }),
                execute: async (_, { findings }) => {
                    reports++;
                    const wrong: string[] = [];
                    for (const written of findings as Written[]) {
                        try {
                            const issue = settleFinding(written, { document, others }, sections, (text) =>
                                look.citations.settle(text),
                            );
                            if (!isKnown(issue, dismissed) && !isKnown(issue, found)) found.push(issue);
                        } catch (error) {
                            if (!(error instanceof Refused)) throw error;
                            wrong.push(`- "${written.summary}": ${error.message}`);
                        }
                    }
                    if (wrong.length && reports < 3)
                        return said(
                            `The others are taken. Call report again with these only, corrected, or without them if they don't hold:\n${wrong.join("\n")}`,
                        );
                    return { ...said("Done."), terminate: true };
                },
            }),
        ],
        followUp: (cut) => {
            if (reports || reminded) return null;
            reminded = true;
            return `${cut ? "You ran out of room while thinking. " : ""}Call \`report\` now with what you found.`;
        },
    });
    // Silence isn't a sound document.
    if (!reports) throw new Error("the model reported nothing");
    return found.slice(0, ISSUES_MAX);
}
