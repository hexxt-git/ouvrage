import type { FoundIssue } from "@ouvrage/agent";
import {
    auditReasonText,
    auditReport,
    auditRuleText,
    type AuditFactProposals,
    type AuditFacts,
    type AuditFieldsFound,
    type AuditPart,
    type AuditPlace,
    type ReviewCategory,
} from "@ouvrage/shared";
import { languageOf, readText, stands, type DocumentText } from "./issues.js";
import type { Db } from "./store/db.js";
import { documentIssues, storeIssues } from "./store/issues.js";
import { lockReviewed } from "./store/reviews.js";
import { tellProjects } from "./tell.js";

const categoryOf = ({ reason: { type } }: AuditPart): ReviewCategory =>
    type === "missing" || type === "blank" ? "missing" : type === "differs" ? "contradiction" : "compliance";

/** The innermost section a passage of the text stands in. */
function placeOf({ sections }: DocumentText, quote: string | null | undefined): AuditPlace | undefined {
    const held = quote && sections.filter(({ lines }) => lines.some((line) => line.includes(quote))).at(-1);
    return held ? { quote, section: held.heading } : undefined;
}

/** Where people settle it: each passage of its own, except for what one change settles. */
function placesOf({ reason, places }: AuditPart, text: DocumentText, proposals: AuditFactProposals) {
    if (reason.type === "differs" || reason.type === "lacks") return places.slice(0, 1);
    const read = {
        procedure: [proposals.procedure, proposals.amount],
        revision: [proposals.priceType, proposals.durationMonths],
    };
    if (reason.type !== "procedure" && reason.type !== "revision") return places;
    return read[reason.type].flatMap((fact) => placeOf(text, fact?.quote) ?? []).slice(0, 1);
}

/** What the rules find in a text, as issues of it, in its language. What stands nowhere goes under its title. */
export function issuesOfAudit(
    {
        markdown,
        proposals,
        fields,
    }: { markdown: string; proposals: AuditFactProposals; fields: AuditFieldsFound },
    facts: AuditFacts,
): FoundIssue[] {
    const text = readText(markdown);
    const title = text.sections[0]?.heading;
    if (title === undefined) return [];
    const locale = languageOf(markdown);
    return auditReport(facts, fields).findings.flatMap(({ rule, parts }) =>
        parts.flatMap((part) => {
            const places = placesOf(part, text, proposals);
            return (places.length ? places : [null]).map((place): FoundIssue => {
                const { reason } = part;
                const here =
                    place && (reason.type === "named" || reason.type === "repealed")
                        ? reason.found.filter((name) => place.quote.includes(name))
                        : [];
                const said = here.length ? { ...reason, found: here } : reason;
                const placed = place && stands(text, place) ? place : { quote: null, section: title };
                return {
                    ...placed,
                    category: categoryOf(part),
                    summary: auditReasonText(locale, said as typeof reason).replace(/\.$/, ""),
                    explanation: auditRuleText(locale, rule).why,
                    against: null,
                    rule,
                };
            });
        }),
    );
}

type Placed = Pick<FoundIssue, "rule" | "quote" | "section" | "summary">;
const same = (a: Placed) => (b: Placed) =>
    a.rule === b.rule && a.quote === b.quote && a.section === b.section && a.summary === b.summary;

/**
 * Puts what the rules find now in the place of what they found `before`, or of all they ever did without it. What
 * people dismissed stays dismissed, and what was settled since isn't brought back. Nothing is done to an approved text.
 */
export async function syncAuditIssues(
    tx: Db,
    organizationId: string,
    documentId: string,
    now: FoundIssue[],
    before?: FoundIssue[],
) {
    const document = await lockReviewed(tx, documentId);
    if (!document || document.status === "approved") return;
    const text = readText(document.markdown);
    const stored = (await documentIssues(tx, documentId)).filter(({ rule }) => rule);
    const gone = stored.filter(
        (issue) => !issue.dismissed && !now.some(same(issue)) && (!before || before.some(same(issue))),
    );
    const added = now.filter(
        (issue) => stands(text, issue) && !stored.some(same(issue)) && !before?.some(same(issue)),
    );
    await storeIssues(tx, documentId, { added, changed: [], gone: gone.map(({ id }) => id) });
    await tellProjects(tx, organizationId);
}
