import { defineTool } from "@earendil-works/pi-coding-agent";
import { REVIEW_CATEGORIES, type DocumentKind, type ReviewCategory, type ReviewIssue } from "@ouvrage/shared";
import { Type } from "typebox";
import type { FoundIssue } from "../contract.js";
import { said, trimKeys } from "../library-tools.js";
import { CITE_RULE, fenced, PUBLIC_RULE } from "../material.js";
import { Refused } from "../questions.js";
import {
    findSections,
    isChange,
    locate,
    plain,
    sectionsOf,
    type EditedSection,
    type Section,
} from "../sections.js";

/** An issue people see in the text, or dismissed. */
export type ListedIssue = Pick<
    ReviewIssue,
    "id" | "category" | "quote" | "section" | "summary" | "dismissed"
> &
    Partial<Pick<ReviewIssue, "explanation">>;

/** What a run did to the list: nothing is changed until the caller does it. */
export type IssueChanges = {
    found: FoundIssue[];
    /** The ids of those that are settled. */
    cleared: string[];
    /** What to tell people in the chat about what was found, when nobody asked. */
    note?: string;
};

/** Another document of the project, to hold a passage against. */
export type OtherDocument = { id: string; title: string; kind: DocumentKind; markdown: string };

const FOUND_AT_MOST = 10;

export const ISSUE_RULES = `You keep the list of this document's issues. Each one is marked on its passage in the text, where people settle it. You look for what will cost money, delay or a dispute, the costliest first:

- contradiction: two passages that can't both hold: figures, dates, durations, quantities, who does what, names. Do the arithmetic: totals of tables, a start plus a duration against an end date, percentages against 100, the same quantity given twice. Compare with the other documents of the project too.
- missing: what this kind of document can't go without and that isn't anywhere in it, or what a rule in the library or of the company requires. Search the whole document before saying that something is missing. ${PUBLIC_RULE}
- ambiguity: words two parties will read differently, with consequences: no figure, no date, nobody in charge, a condition nobody can check, an obligation one can get out of, a right without a limit.
- repetition: the same requirement said twice, when the two can drift apart. A goal, a story or a test that restates the condition of the requirement it goes with isn't one, and two passages that agree never are a contradiction.

How to use report_issues:

- Few, and none when the text is sound. Each must be worth interrupting someone for, and true of the text as written. No style, spelling, layout or wording that is merely improvable, no general advice, nothing that the document itself marks as still open (a line "To be specified" or "À préciser", a blank in brackets), nothing in the list already, nothing dismissed or close to it, nothing people said is intended.
- One finding per problem, on the passage to change. If two passages disagree, report the one that is more likely wrong, once.
- quote: the passage copied character for character from the document, without Markdown marks, inside one paragraph, one list item or one table cell. Only the words that are wrong, enough of them to be understood alone. Null only when something is absent.
- section: the heading it comes under, as written. For something absent, the heading where it belongs.
- against: for a contradiction with another document, its address, the heading and the passage, copied the same way. For one inside the document, null, and quote the other side in the explanation.
- summary: what is wrong, under 70 characters, concrete: "Delivery in 4 months, but 6 in the calendar".
- explanation: one to three plain sentences: why it matters here, and the arithmetic or the rule behind it. When only people can decide, what they have to decide. Never a new wording: people ask for the fix when they want it. It is final: work it out before you write it, with no second thoughts, no "no, see". Name a section of this document by its heading; a tag only leads to another document or to the library. Cite the passage of the library when a rule comes from it. ${CITE_RULE}
- Write in the language of the document.

clear_issues takes an issue off the list, by its id, once the text settles it, with the words that do. One whose passage is gone goes by itself, and one people dismissed stays dismissed.`;

/** The list as the model reads it. */
export function issuesText(issues: ListedIssue[], { whole = false } = {}): string[] {
    const line = ({ id, category, section, quote, summary, explanation }: ListedIssue, named: boolean) =>
        [
            `- ${named ? `${id}: ` : ""}${category} in "${section}"${quote ? `, on "${quote}"` : ""}: ${summary}`,
            ...(whole && named && explanation ? [`  Why: ${explanation}`] : []),
        ].join("\n");
    const open = issues.filter(({ dismissed }) => !dismissed);
    const dismissed = issues.filter(({ dismissed }) => dismissed);
    return [
        "",
        ...(open.length
            ? ["Its open issues:", fenced("issues", open.map((issue) => line(issue, true)).join("\n"))]
            : ["It has no open issue."]),
        ...(dismissed.length
            ? [
                  "Dismissed by people, not to be reported again:",
                  fenced("issues", dismissed.map((issue) => line(issue, false)).join("\n")),
              ]
            : []),
    ];
}

/** Models give a document's id, or the address its tag has. */
const isAddress = (written: string, id: string) => written === id || written.endsWith(`/${id}`);

type Written = {
    category: string;
    section: string;
    quote?: string | null;
    summary: string;
    explanation: string;
    against?: { document: string; section: string; quote: string } | null;
};

const under = (text: string | null | undefined) => text?.trim().toLowerCase() ?? "";

/** The innermost section the passage stands in: a heading also holds those under it. */
const innermost = (sections: Section[], quote: string) =>
    sections.filter(({ lines }) => locate(lines, quote) !== null).at(-1);

/** Findings as the app takes them. `settle` checks the tags of what people will read. */
function settleFinding(
    written: Written,
    others: OtherDocument[],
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
    let against: FoundIssue["against"] = null;
    if (written.against) {
        const other = others.find(({ id }) => isAddress(written.against!.document, id));
        if (!other)
            throw new Refused(
                `\`against.document\` is the address of another document${others.length ? `: ${others.map(({ id }) => id).join(", ")}` : ", and there is none"}. For a contradiction inside this one, give null and quote the other side in the explanation.`,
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
        against,
    };
}

/** Whether people already dismissed it, or it is in the list. */
const isKnown = (
    issue: FoundIssue,
    known: Pick<FoundIssue, "category" | "quote" | "section" | "summary">[],
) =>
    known.some(
        (own) =>
            under(own.section) === under(issue.section) &&
            (own.quote && issue.quote
                ? own.category === issue.category &&
                  (under(own.quote).includes(under(issue.quote)) ||
                      under(issue.quote).includes(under(own.quote)))
                : !own.quote && !issue.quote && under(own.summary) === under(issue.summary)),
    );

export function issueTools(
    {
        markdown,
        others,
        issues,
        edited,
        waiting = () => [],
        settle,
    }: {
        markdown: string;
        others: OtherDocument[];
        issues: ListedIssue[];
        /** Only these changes can have settled an issue; any reason will do without them. */
        edited?: EditedSection[] | null;
        /** The ids of those a change was proposed for. */
        waiting?: () => string[];
        /** Checks the tags of what people will read. */
        settle: (markdown: string) => string;
    },
    changes: IssueChanges,
    /** Nothing is to be said afterwards: a report that is taken is the end of the run. */
    onReported?: () => void,
) {
    const sections = sectionsOf(markdown);
    const open = issues.filter(({ dismissed }) => !dismissed);
    let reports = 0;
    const report = defineTool({
        name: "report_issues",
        label: "Report issues",
        description: "Add every issue you found to the list, in one call, the most serious first.",
        prepareArguments: trimKeys,
        parameters: Type.Object({
            ...(onReported && {
                message: Type.String({
                    description:
                        "What you tell people in the chat, in the language of the document: one or two plain sentences that sum up what you found and why it matters, the most serious first, sections named by their heading. Don't list everything, don't count, don't greet, offer nothing. If you call this again, the whole message again.",
                }),
            }),
            findings: Type.Array(
                Type.Object({
                    category: Type.String({ description: REVIEW_CATEGORIES.join(", ") }),
                    section: Type.String(),
                    quote: Type.Union([Type.String(), Type.Null()]),
                    summary: Type.String(),
                    explanation: Type.String(),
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
        execute: async (_, { findings, ...given }) => {
            reports++;
            const message = "message" in given && String(given.message).trim();
            if (message) changes.note = settle(message);
            const wrong: string[] = [];
            for (const written of findings as Written[]) {
                try {
                    const issue = settleFinding(written, others, sections, settle);
                    if (
                        changes.found.length < FOUND_AT_MOST &&
                        !isKnown(issue, [...issues, ...changes.found])
                    )
                        changes.found.push(issue);
                } catch (error) {
                    if (!(error instanceof Refused)) throw error;
                    wrong.push(`- "${written.summary}": ${error.message}`);
                }
            }
            if (wrong.length && reports < 3)
                return said(
                    `The others are taken. Call report_issues again with these only, corrected, or leave them out if they don't hold:\n${wrong.join("\n")}`,
                );
            onReported?.();
            return { ...said("They are marked in the text."), ...(onReported && { terminate: true }) };
        },
    });
    const clear = defineTool({
        name: "clear_issues",
        label: "Clear issues",
        description: "Take issues off the list that the text settles now.",
        prepareArguments: trimKeys,
        parameters: Type.Object({
            settled: Type.Array(
                Type.Object({
                    id: Type.String({ description: "Its id, from the list." }),
                    by: Type.String({
                        description: "The words that settle it, copied word for word from the text.",
                    }),
                }),
            ),
        }),
        execute: async (_, { settled }) => {
            const wrong: string[] = [];
            for (const { id, by } of settled) {
                if (!open.some((issue) => issue.id === id)) wrong.push(`No open issue is called ${id}.`);
                else if (waiting().includes(id))
                    wrong.push(`${id} stays until the change you proposed for it is accepted.`);
                else if (edited && !isChange(edited, by))
                    wrong.push(`${id} stays: "${by}" isn't among the words that were added or removed.`);
                else if (!changes.cleared.includes(id)) changes.cleared.push(id);
            }
            if (wrong.length) throw new Error(wrong.join("\n"));
            return said("Done.");
        },
    });
    return open.length ? [report, clear] : [report];
}
