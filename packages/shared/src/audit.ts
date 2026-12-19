import { z } from "zod";
import type { DocumentKind, ProjectDocument } from "./documents.js";
import type { ReviewIssue } from "./editor.js";
import type { Project } from "./projects.js";

/**
 * The audit of a cahier des charges for Algerian public procurement. The model only reads: it proposes the facts of
 * the purchase and finds the fields, each with the passage it comes from. Which rules apply and whether each holds is
 * decided here, in code, so the same document and facts always give the same report.
 */

/** What is bought and by whom: decides which rules apply. People confirm them; the model only proposes. */
export const AUDIT_BUYERS = ["administration", "publicCompany", "private"] as const;
export const AUDIT_NATURES = ["supplies", "works", "services", "studies"] as const;
/** The public procedures of `PROCEDURES`. */
export const AUDIT_PROCEDURES = [
    "consultation",
    "open",
    "openMinimum",
    "restricted",
    "contest",
    "negotiated",
] as const;
export const AUDIT_PRICE_TYPES = ["firm", "revisable", "updatable"] as const;

const yesNo = z.boolean().nullable().optional();
export const auditFactsSchema = z.object({
    buyer: z.enum(AUDIT_BUYERS).nullable().optional(),
    nature: z.enum(AUDIT_NATURES).nullable().optional(),
    /** Dinars, all taxes included. */
    amount: z.number().nonnegative().max(1e13).nullable().optional(),
    procedure: z.enum(AUDIT_PROCEDURES).nullable().optional(),
    durationMonths: z.number().nonnegative().max(600).nullable().optional(),
    priceType: z.enum(AUDIT_PRICE_TYPES).nullable().optional(),
    personalData: yesNo,
    hostingAbroad: yesNo,
    customSoftware: yesNo,
    hardware: yesNo,
});
export type AuditFacts = z.infer<typeof auditFactsSchema>;
export type AuditFactId = keyof AuditFacts;

export type AuditFactDef =
    | { id: AuditFactId; type: "choice"; choices: readonly string[] }
    | { id: AuditFactId; type: "number"; unit: "dzd" | "months" }
    | { id: AuditFactId; type: "yesNo" };

/** In the order they are asked. */
export const AUDIT_FACTS: AuditFactDef[] = [
    { id: "buyer", type: "choice", choices: AUDIT_BUYERS },
    { id: "nature", type: "choice", choices: AUDIT_NATURES },
    { id: "amount", type: "number", unit: "dzd" },
    { id: "procedure", type: "choice", choices: AUDIT_PROCEDURES },
    { id: "durationMonths", type: "number", unit: "months" },
    { id: "priceType", type: "choice", choices: AUDIT_PRICE_TYPES },
    { id: "personalData", type: "yesNo" },
    { id: "hostingAbroad", type: "yesNo" },
    { id: "customSoftware", type: "yesNo" },
    { id: "hardware", type: "yesNo" },
];

/** A fact the model read, with the passage it read it in; `quote` is null when it was inferred. */
export type AuditFactProposal = { value: string | number | boolean; quote: string | null };
export type AuditFactProposals = Partial<Record<AuditFactId, AuditFactProposal>>;

/** The proposals as facts, leaving out any value that isn't one the fact can have. */
export function proposedFacts(proposals: AuditFactProposals): AuditFacts {
    const raw = Object.fromEntries(Object.entries(proposals).map(([id, own]) => [id, own?.value]));
    const facts: Record<string, unknown> = {};
    for (const [id, value] of Object.entries(raw)) {
        const parsed = auditFactsSchema.shape[id as AuditFactId]?.safeParse(value);
        if (parsed?.success && parsed.data !== undefined) facts[id] = parsed.data;
    }
    return facts as AuditFacts;
}

/** Award thresholds, all taxes included (décret 15-247 art. 13, kept in force by loi 23-12 art. 112). */
export const AUDIT_THRESHOLDS: Record<(typeof AUDIT_NATURES)[number], number> = {
    supplies: 12_000_000,
    works: 12_000_000,
    services: 6_000_000,
    studies: 6_000_000,
};

/** The facts with what follows from them. Null is unknown. */
export type DerivedFacts = AuditFacts & {
    subjectToLaw: boolean | null;
    threshold: number | null;
    aboveThreshold: boolean | null;
    /** Not a consultation: a call for tenders or another formal procedure. */
    formal: boolean | null;
};

export function deriveFacts(facts: AuditFacts): DerivedFacts {
    const threshold = facts.nature ? AUDIT_THRESHOLDS[facts.nature] : null;
    return {
        ...facts,
        // A public company follows the law when it spends public money, which the document rarely says: the stricter reading.
        subjectToLaw: facts.buyer ? facts.buyer !== "private" : null,
        threshold,
        aboveThreshold: threshold !== null && facts.amount != null ? facts.amount > threshold : null,
        formal: facts.procedure ? facts.procedure !== "consultation" : null,
    };
}

export type AuditFieldType = "text" | "number" | "percent" | "days" | "months";

/** Where a field stands in the document. `value` is null when the document leaves it blank to fill in. */
export type AuditOccurrence = {
    value: string | number | null;
    quote: string;
    section: string;
    /** The lot it is about, when the document has several. */
    lot: string | null;
};
export type AuditFieldsFound = Partial<Record<AuditFieldId, AuditOccurrence[]>>;

export const AUDIT_SEVERITIES = ["error", "warning", "info"] as const;
export type AuditSeverity = (typeof AUDIT_SEVERITIES)[number];
/**
 * How sure the rule is: `law` is read in the text of a law or decree, `practice` is how it is done and what a
 * procurement committee expects, `reference` comes from a foreign or general standard. Only `law` gives an error.
 */
export type AuditEvidence = "law" | "practice" | "reference";

export const AUDIT_RULE_IDS = [
    "LEG-001",
    "LEG-002",
    "LEG-005",
    "LEG-006",
    "LEG-007",
    "LEG-008",
    "LEG-009",
    "LEG-010",
    "LEG-011",
    "LEG-012",
    "LEG-013",
    "LEG-014",
    "LEG-016",
    "LEG-017",
    "LEG-022",
    "LEG-024",
    "LEG-025",
    "LEG-028",
    "REQ-006",
    "IT-001",
    "IT-009",
    "DAT-001",
    "DAT-002",
] as const;
export type AuditRuleId = (typeof AUDIT_RULE_IDS)[number];

export type AuditReason =
    | { type: "missing"; field: AuditFieldId }
    | { type: "blank"; field: AuditFieldId }
    | { type: "above"; field: AuditFieldId; value: number; limit: number }
    | { type: "below"; field: AuditFieldId; value: number; limit: number }
    | { type: "differs"; field: AuditFieldId; values: string[]; lot: string | null }
    | { type: "lacks"; field: AuditFieldId; expected: string[] }
    | { type: "repealed"; field: AuditFieldId; found: string[] }
    /** Named without any of the words that make it acceptable ("ou équivalent", a compatibility). */
    | { type: "named"; field: AuditFieldId; found: string[] }
    | { type: "procedure"; amount: number; threshold: number }
    | { type: "revision"; aboveThreshold: boolean; durationMonths: number };

export type AuditRule = {
    id: AuditRuleId;
    /** When the buyer follows loi 23-12, and when it doesn't (the law is then good practice). */
    severity: AuditSeverity;
    otherwise?: AuditSeverity;
    evidence: AuditEvidence;
    /** Facts it can't be decided without: while one is unknown the rule is to confirm, never left out quietly. */
    needs: AuditFactId[];
    /** Whether it applies, once `needs` are known. */
    applies?: (facts: DerivedFacts) => boolean;
    /** What only the facts can show, beside the checks of its fields. */
    compute?: (facts: DerivedFacts, found: AuditFieldsFound) => AuditReason[];
    /** Entries of the knowledge base it rests on (`KnowledgeEntry["id"]`). */
    sources: string[];
};

type FieldCheck = {
    required?: boolean | ((facts: DerivedFacts) => boolean);
    max?: number;
    min?: number;
    /** Two different values for the same lot contradict each other. */
    single?: boolean;
    /** At least one must be cited. */
    includes?: string[];
    /** Repealed texts or wrong numbers. */
    forbidden?: string[];
    /** Each occurrence is a fault unless its passage says one of these (compared without accents or case). */
    unless?: string[];
};

export type AuditField = {
    id: AuditFieldId;
    type: AuditFieldType;
    /** The rule a missing value or a broken limit is reported under. */
    rule: AuditRuleId;
    check: FieldCheck;
    /** For the model, in English: what to look for. */
    hint: string;
};

export const AUDIT_FIELD_IDS = [
    "brandNamed",
    "subject",
    "buyerName",
    "legalReferences",
    "awardCriteria",
    "priceStated",
    "revisionFormula",
    "paymentTerms",
    "paymentDays",
    "advancePercent",
    "performanceBondPercent",
    "executionPeriod",
    "latePenalties",
    "penaltyCap",
    "acceptance",
    "termination",
    "disputes",
    "subcontractingPercent",
    "warrantyMonths",
    "intellectualProperty",
    "personalDataClause",
    "transferAuthorisation",
] as const;
export type AuditFieldId = (typeof AUDIT_FIELD_IDS)[number];

export const AUDIT_FIELDS: AuditField[] = [
    {
        id: "brandNamed",
        type: "text",
        rule: "LEG-001",
        check: { unless: ["equivalent", "equivalente", "compatible", "compatibilite", "compatibility"] },
        hint: "Each place a requirement names a brand, manufacturer, model, product line or catalogue reference (Cisco, Catalyst 9200, HP, Dell, Intel Xeon, Microsoft, Fortinet, a part number). The value is the brand and model. Quote the whole sentence, with any « ou équivalent » or reason it gives. Not the forms the bidders fill in.",
    },
    {
        id: "subject",
        type: "text",
        rule: "LEG-025",
        check: { required: true, single: true },
        hint: "The subject of the contract or consultation, as stated (its title).",
    },
    {
        id: "buyerName",
        type: "text",
        rule: "LEG-025",
        check: { single: true },
        hint: "The name of the buyer (service contractant) each time it is named in the header, subject or contract.",
    },
    {
        id: "legalReferences",
        type: "text",
        rule: "LEG-024",
        check: {
            required: true,
            includes: ["23-12", "15-247"],
            forbidden: ["10-236", "02-250", "12-23", "12-25"],
        },
        hint: "Each law or decree cited as a legal basis, with its number, such as « loi n° 23-12 » or « décret présidentiel n° 15-247 ». One occurrence per text cited.",
    },
    {
        id: "awardCriteria",
        type: "text",
        rule: "LEG-002",
        check: { required: true },
        hint: "Each criterion used to score the bids, with its points or weight, such as « Offre financière : 60 points ».",
    },
    {
        id: "priceStated",
        type: "text",
        rule: "LEG-005",
        check: { required: true, single: true },
        hint: "What the document says the price is: firm (ferme), revisable (révisable) or updatable (actualisable).",
    },
    {
        id: "revisionFormula",
        type: "text",
        rule: "LEG-005",
        check: { required: (facts) => facts.priceType === "revisable" },
        hint: "The formula used to revise the price, with its indexes and fixed part.",
    },
    {
        id: "paymentTerms",
        type: "text",
        rule: "LEG-010",
        check: { required: true },
        hint: "How and when the contractor is paid: instalments, invoices, the account, the conditions.",
    },
    {
        id: "paymentDays",
        type: "days",
        rule: "LEG-028",
        check: { max: 30 },
        hint: "The time limit to pay an invoice, in days.",
    },
    {
        id: "advancePercent",
        type: "percent",
        rule: "LEG-011",
        check: { max: 15 },
        hint: "The flat-rate advance (avance forfaitaire) as a percentage of the price.",
    },
    {
        id: "performanceBondPercent",
        type: "percent",
        rule: "LEG-016",
        check: { required: true, min: 5, max: 10 },
        hint: "The performance bond (caution de bonne exécution) as a percentage of the contract amount.",
    },
    {
        id: "executionPeriod",
        type: "days",
        rule: "LEG-009",
        check: { required: true, single: true },
        hint: "The time allowed to perform the contract, converted to days (one month is 30 days).",
    },
    {
        id: "latePenalties",
        type: "text",
        rule: "LEG-007",
        check: { required: true },
        hint: "The penalties for delay: their rate and how they are calculated.",
    },
    {
        id: "penaltyCap",
        type: "percent",
        rule: "LEG-008",
        check: { required: true, max: 10 },
        hint: "The ceiling of the delay penalties, as a percentage of the contract amount.",
    },
    {
        id: "acceptance",
        type: "text",
        rule: "LEG-012",
        check: { required: true },
        hint: "How the work is accepted (réception provisoire, définitive, minutes, reservations).",
    },
    {
        id: "termination",
        type: "text",
        rule: "LEG-013",
        check: { required: true },
        hint: "When and how the contract can be terminated (résiliation).",
    },
    {
        id: "disputes",
        type: "text",
        rule: "LEG-014",
        check: { required: true },
        hint: "How disputes are settled and which law applies.",
    },
    {
        id: "subcontractingPercent",
        type: "percent",
        rule: "LEG-017",
        check: { max: 40 },
        hint: "The share of the contract that may be subcontracted, as a percentage.",
    },
    {
        id: "warrantyMonths",
        type: "months",
        rule: "IT-009",
        check: { required: true, single: true },
        hint: "The warranty period of the equipment, in months.",
    },
    {
        id: "intellectualProperty",
        type: "text",
        rule: "IT-001",
        check: { required: true },
        hint: "Who owns the software, code or results developed under the contract.",
    },
    {
        id: "personalDataClause",
        type: "text",
        rule: "DAT-001",
        check: { required: true },
        hint: "The clause that binds the contractor about the personal data it handles: instructions, security, confidentiality, no reuse.",
    },
    {
        id: "transferAuthorisation",
        type: "text",
        rule: "DAT-002",
        check: { required: true },
        hint: "A requirement that personal data stay in Algeria, or that a transfer abroad be authorised by the ANPDP.",
    },
];

export const AUDIT_RULES: AuditRule[] = [
    {
        id: "LEG-001",
        severity: "error",
        otherwise: "warning",
        evidence: "law",
        needs: [],
        sources: ["procurement/describing-the-need"],
    },
    {
        id: "LEG-002",
        severity: "error",
        otherwise: "warning",
        evidence: "law",
        needs: ["procedure"],
        applies: (facts) => facts.procedure !== "negotiated",
        sources: ["procurement/award-criteria-and-scoring"],
    },
    {
        id: "LEG-005",
        severity: "error",
        otherwise: "warning",
        evidence: "law",
        needs: [],
        sources: ["procurement/price-and-revision"],
    },
    {
        id: "LEG-006",
        severity: "error",
        otherwise: "info",
        evidence: "law",
        needs: ["priceType", "amount", "nature", "durationMonths"],
        applies: (facts) => facts.priceType === "revisable",
        compute: ({ aboveThreshold, durationMonths }) =>
            aboveThreshold === false || durationMonths! < 3
                ? [{ type: "revision", aboveThreshold: aboveThreshold!, durationMonths: durationMonths! }]
                : [],
        sources: ["procurement/price-and-revision"],
    },
    {
        id: "LEG-007",
        severity: "error",
        otherwise: "warning",
        evidence: "law",
        needs: [],
        sources: ["procurement/deadlines-and-penalties"],
    },
    {
        id: "LEG-008",
        severity: "warning",
        evidence: "practice",
        needs: [],
        sources: ["procurement/deadlines-and-penalties"],
    },
    {
        id: "LEG-009",
        severity: "error",
        otherwise: "warning",
        evidence: "law",
        needs: [],
        sources: ["procurement/deadlines-and-penalties"],
    },
    {
        id: "LEG-010",
        severity: "error",
        otherwise: "warning",
        evidence: "law",
        needs: [],
        sources: ["procurement/advances-and-payments"],
    },
    {
        id: "LEG-011",
        severity: "warning",
        otherwise: "info",
        evidence: "practice",
        needs: [],
        sources: ["procurement/advances-and-payments"],
    },
    {
        id: "LEG-012",
        severity: "error",
        otherwise: "warning",
        evidence: "law",
        needs: [],
        sources: ["procurement/acceptance-and-warranty"],
    },
    {
        id: "LEG-013",
        severity: "error",
        otherwise: "warning",
        evidence: "law",
        needs: [],
        sources: ["procurement/termination-and-disputes"],
    },
    {
        id: "LEG-014",
        severity: "error",
        otherwise: "warning",
        evidence: "law",
        needs: [],
        sources: ["procurement/termination-and-disputes"],
    },
    {
        id: "LEG-016",
        severity: "warning",
        otherwise: "info",
        evidence: "practice",
        needs: ["procedure", "durationMonths"],
        applies: (facts) => facts.formal === true && facts.durationMonths! > 3,
        sources: ["procurement/guarantees-and-bonds"],
    },
    {
        id: "LEG-017",
        severity: "warning",
        evidence: "law",
        needs: [],
        sources: ["procurement/subcontracting-and-consortia"],
    },
    {
        id: "LEG-022",
        severity: "error",
        otherwise: "info",
        evidence: "law",
        needs: ["procedure", "amount", "nature"],
        compute: ({ procedure, aboveThreshold, amount, threshold }) =>
            procedure === "consultation" && aboveThreshold
                ? [{ type: "procedure", amount: amount!, threshold: threshold! }]
                : [],
        sources: ["procurement/thresholds", "procurement/award-procedures"],
    },
    {
        id: "LEG-024",
        severity: "warning",
        otherwise: "info",
        evidence: "law",
        needs: [],
        sources: ["procurement/legal-framework-in-force"],
    },
    {
        id: "LEG-025",
        severity: "warning",
        evidence: "practice",
        needs: [],
        sources: ["procurement/cahier-des-charges-structure"],
    },
    {
        id: "LEG-028",
        severity: "warning",
        otherwise: "info",
        evidence: "practice",
        needs: [],
        sources: ["procurement/advances-and-payments"],
    },
    {
        id: "REQ-006",
        severity: "warning",
        evidence: "practice",
        needs: [],
        sources: ["procurement/cahier-des-charges-structure"],
    },
    {
        id: "IT-001",
        severity: "warning",
        evidence: "reference",
        needs: ["customSoftware"],
        applies: (facts) => facts.customSoftware === true,
        sources: ["digital/software-intellectual-property"],
    },
    {
        id: "IT-009",
        severity: "warning",
        evidence: "practice",
        needs: ["hardware"],
        applies: (facts) => facts.hardware === true,
        sources: ["procurement/acceptance-and-warranty"],
    },
    {
        id: "DAT-001",
        severity: "error",
        evidence: "law",
        needs: ["personalData"],
        applies: (facts) => facts.personalData === true,
        sources: ["digital/personal-data-law"],
    },
    {
        id: "DAT-002",
        severity: "error",
        evidence: "law",
        needs: ["personalData", "hostingAbroad"],
        applies: (facts) => facts.personalData === true && facts.hostingAbroad === true,
        sources: ["digital/data-transfer-abroad"],
    },
];

export const auditRule = (id: AuditRuleId) => AUDIT_RULES.find((rule) => rule.id === id)!;
export const auditField = (id: AuditFieldId) => AUDIT_FIELDS.find((field) => field.id === id)!;

/** The places a finding or a passed rule rests on. */
export type AuditPlace = { quote: string; section: string };

export type AuditPart = { reason: AuditReason; places: AuditPlace[] };

export type AuditFinding = {
    rule: AuditRuleId;
    severity: AuditSeverity;
    evidence: AuditEvidence;
    reasons: AuditReason[];
    places: AuditPlace[];
    /** Each reason with its own places. */
    parts: AuditPart[];
    sources: string[];
};

export type AuditReport = {
    /** The most serious first. */
    findings: AuditFinding[];
    /** Rules that can't be decided until these facts are known. */
    toConfirm: { rule: AuditRuleId; needs: AuditFactId[]; sources: string[] }[];
    /** Rules that apply and hold, with where the document says what makes them hold. */
    passed: { rule: AuditRuleId; places: AuditPlace[] }[];
    counts: Record<AuditSeverity, number>;
};

/** A number as written in a document: "8 000 000 DA", "15 %", "30 jours", "1,5". */
export function auditNumber(value: string | number | null): number | null {
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    if (!value) return null;
    const digits = /-?\d[\d\s.,\u00a0\u202f]*/.exec(value)?.[0];
    if (!digits) return null;
    const compact = digits.replace(/[\s\u00a0\u202f]/g, "");
    // A comma or a dot followed by exactly three digits groups thousands; otherwise it is the decimal mark.
    const normal =
        /[.,]\d{3}(?:[.,]\d{3})*$/.test(compact) && !/[.,]\d{1,2}$/.test(compact)
            ? compact.replace(/[.,]/g, "")
            : compact.replace(/\.(?=.*[.,])/g, "").replace(",", ".");
    const number = Number.parseFloat(normal);
    return Number.isFinite(number) ? number : null;
}

const NUMERIC: AuditFieldType[] = ["number", "percent", "days", "months"];

/** Words without accents, case or punctuation. */
const bare = (text: string) =>
    text
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();

/** What two values are compared by: their number, or their bare words. */
function sameness(value: string | number, type: AuditFieldType): string {
    if (NUMERIC.includes(type)) {
        const number = auditNumber(value);
        if (number !== null) return String(number);
    }
    return bare(String(value));
}

const place = ({ quote, section }: AuditOccurrence): AuditPlace => ({ quote, section });
const filled = (occurrences: AuditOccurrence[]) =>
    occurrences.filter(({ value }) => value !== null && value !== "");

const SEVERITY_ORDER: Record<AuditSeverity, number> = { error: 0, warning: 1, info: 2 };

/** Which rules apply to these facts, and the report on what was found. Deterministic: no model, no clock. */
export function auditReport(facts: AuditFacts, found: AuditFieldsFound): AuditReport {
    const derived = deriveFacts(facts);
    const reasons = new Map<AuditRuleId, Pick<AuditFinding, "reasons" | "places" | "parts">>();
    const report = (rule: AuditRuleId, reason: AuditReason, places: AuditPlace[] = []) => {
        const own = reasons.get(rule) ?? { reasons: [], places: [], parts: [] };
        own.reasons.push(reason);
        own.parts.push({ reason, places });
        for (const at of places)
            if (!own.places.some((known) => known.quote === at.quote && known.section === at.section))
                own.places.push(at);
        reasons.set(rule, own);
    };

    const toConfirm: AuditReport["toConfirm"] = [];
    const applying = new Set<AuditRuleId>();
    for (const rule of AUDIT_RULES) {
        const unknown = rule.needs.filter((id) => derived[id] == null);
        if (unknown.length) toConfirm.push({ rule: rule.id, needs: unknown, sources: rule.sources });
        else if (!rule.applies || rule.applies(derived)) applying.add(rule.id);
    }

    for (const field of AUDIT_FIELDS) {
        if (!applying.has(field.rule)) continue;
        const { check, id, type } = field;
        const occurrences = found[id] ?? [];
        const values = filled(occurrences);
        const blanks = occurrences.filter((own) => !values.includes(own));
        const required =
            typeof check.required === "function" ? check.required(derived) : Boolean(check.required);
        if (required && !values.length) {
            if (blanks.length) report(field.rule, { type: "blank", field: id }, blanks.map(place));
            else report(field.rule, { type: "missing", field: id });
            continue;
        }
        if (NUMERIC.includes(type))
            for (const own of values) {
                const number = auditNumber(own.value);
                if (number === null) continue;
                if (check.max !== undefined && number > check.max)
                    report(field.rule, { type: "above", field: id, value: number, limit: check.max }, [
                        place(own),
                    ]);
                else if (check.min !== undefined && number < check.min)
                    report(field.rule, { type: "below", field: id, value: number, limit: check.min }, [
                        place(own),
                    ]);
            }
        const said = (own: AuditOccurrence) => `${own.value} ${own.quote}`;
        if (
            check.includes &&
            values.length &&
            !values.some((own) => check.includes!.some((text) => said(own).includes(text)))
        )
            report(
                field.rule,
                { type: "lacks", field: id, expected: check.includes },
                values.slice(0, 3).map(place),
            );
        if (check.forbidden) {
            const wrong = values.filter((own) => check.forbidden!.some((text) => said(own).includes(text)));
            if (wrong.length)
                report(
                    field.rule,
                    {
                        type: "repealed",
                        field: id,
                        found: check.forbidden.filter((text) =>
                            wrong.some((own) => said(own).includes(text)),
                        ),
                    },
                    wrong.map(place),
                );
        }
        if (check.unless) {
            const named = values.filter(
                (own) => !check.unless!.some((word) => bare(said(own)).includes(word)),
            );
            if (named.length)
                report(
                    field.rule,
                    {
                        type: "named",
                        field: id,
                        found: [...new Set(named.map(({ value }) => String(value)))],
                    },
                    named.map(place),
                );
        }
        if (check.single && values.length > 1) {
            const byLot = new Map<string | null, AuditOccurrence[]>();
            for (const own of values) byLot.set(own.lot, [...(byLot.get(own.lot) ?? []), own]);
            for (const [lot, group] of byLot) {
                const distinct = new Map<string, AuditOccurrence>();
                for (const own of group) {
                    const key = sameness(own.value!, type);
                    if (!distinct.has(key)) distinct.set(key, own);
                }
                if (distinct.size < 2) continue;
                const differing = [...distinct.values()];
                // Who and what the contract is about have a rule of their own; any other value goes under REQ-006.
                const rule = field.rule === "LEG-025" ? "LEG-025" : "REQ-006";
                if (rule === "REQ-006" && !applying.has("REQ-006")) continue;
                report(
                    rule,
                    { type: "differs", field: id, values: differing.map(({ value }) => String(value)), lot },
                    differing.map(place),
                );
            }
        }
    }

    for (const rule of AUDIT_RULES)
        if (rule.compute && applying.has(rule.id))
            for (const reason of rule.compute(derived, found)) report(rule.id, reason);

    const findings: AuditFinding[] = [...reasons].map(([id, own]) => {
        const rule = auditRule(id);
        return {
            rule: id,
            severity: derived.subjectToLaw === false ? (rule.otherwise ?? rule.severity) : rule.severity,
            evidence: rule.evidence,
            reasons: own.reasons,
            places: own.places,
            parts: own.parts,
            sources: rule.sources,
        };
    });
    findings.sort(
        (a, b) =>
            SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
            AUDIT_RULE_IDS.indexOf(a.rule) - AUDIT_RULE_IDS.indexOf(b.rule),
    );

    const passed = AUDIT_RULES.filter(({ id }) => applying.has(id) && !reasons.has(id)).map(({ id }) => ({
        rule: id,
        places: AUDIT_FIELDS.filter((field) => field.rule === id)
            .flatMap(({ id: field }) => filled(found[field] ?? []))
            .slice(0, 3)
            .map(place),
    }));

    const counts = { error: 0, warning: 0, info: 0 };
    for (const { severity } of findings) counts[severity]++;
    return { findings, toConfirm, passed, counts };
}

/** The kinds the rules are about; a file of any other kind is only read by the review. */
export const AUDITED_KINDS: DocumentKind[] = ["cdc", "tdr"];

export const AUDIT_STATUSES = ["reading", "ready", "failed"] as const;
export type AuditStatus = (typeof AUDIT_STATUSES)[number];

/** What the audit of a document says, beside its open issues. */
export type AuditDetail = {
    document: Pick<ProjectDocument, "id" | "title" | "kind"> & { project: Pick<Project, "id" | "name"> };
    /** Null when the rules aren't about this kind of document. */
    status: AuditStatus | null;
    /** People confirmed the facts; until then the report rests on what the model proposed. */
    confirmed: boolean;
    proposals: AuditFactProposals;
    /** The confirmed facts, or the proposed ones until then. */
    facts: AuditFacts;
    report: AuditReport | null;
    /** What the file reading left out (pictures…), in the language of whoever uploaded it. */
    incomplete: string | null;
    /** Those still open, of the rules (`rule`) and of the review. */
    issues: ReviewIssue[];
    /** The review hasn't read the text yet. */
    reviewing: boolean;
    /** Approved, or its project is archived: it can only be read. */
    locked: boolean;
};
