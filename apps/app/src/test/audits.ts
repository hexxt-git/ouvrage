import {
    auditReasonText,
    auditReport,
    auditRuleText,
    proposedFacts,
    type AuditDetail,
    type AuditFactProposals,
    type AuditFacts,
    type AuditFieldsFound,
    type AuditOccurrence,
    type ReviewIssue,
} from "@ouvrage/shared";

const at = (value: string | number | null, quote: string, section: string): AuditOccurrence => ({
    value,
    quote,
    section,
    lot: null,
});

const PROPOSALS: AuditFactProposals = {
    buyer: { value: "administration", quote: "l'Assemblée populaire communale de Bir El Djir" },
    nature: { value: "supplies", quote: null },
    amount: { value: 14_000_000, quote: "Le montant estimé est de 14 000 000 DA TTC." },
    procedure: { value: "consultation", quote: "selon la procédure de consultation" },
    priceType: { value: "firm", quote: "Les prix sont fermes et non révisables." },
};

const FIELDS: AuditFieldsFound = {
    subject: [at("Fourniture de mobilier scolaire", "la fourniture de 600 tables", "Article 1 : Objet")],
    legalReferences: [at("loi n° 23-12", "loi n° 23-12 du 5 août 2023", "Article 3 : Références")],
    awardCriteria: [
        at("Offre financière : 60 points", "Offre financière : 60 points.", "Article 5 : Critères"),
    ],
    priceStated: [at("fermes", "Les prix sont fermes et non révisables.", "Article 7 : Prix")],
    executionPeriod: [
        at(60, "fixé à 60 jours", "Article 6 : Délai d'exécution"),
        at(90, "dans un délai de trois mois", "Article 11 : Livraison"),
    ],
    advancePercent: [at(20, "Une avance forfaitaire de 20 %", "Article 8 : Avance")],
    paymentTerms: [at("par virement", "Le paiement intervient par virement", "Article 8 : Avance")],
    latePenalties: [
        at("1/1000 par jour", "une pénalité de 1/1000 par jour de retard", "Article 10 : Pénalités"),
    ],
    penaltyCap: [at(10, "ne peut excéder 10 %", "Article 10 : Pénalités")],
    acceptance: [at(null, "Réception : ……………", "Article 11 : Livraison")],
    termination: [at("après mise en demeure", "résilier après mise en demeure", "Article 12 : Résiliation")],
};

const FOUND: ReviewIssue = {
    id: "issue_review",
    category: "ambiguity",
    quote: "Les tables sont solides.",
    section: "Article 1 : Objet",
    summary: "« Solides » ne se vérifie pas",
    explanation: "Aucune norme ni essai : un lot fragile ne pourra pas être refusé.",
    against: null,
    dismissed: false,
};

const reportOf = (facts: AuditFacts) => auditReport(facts, FIELDS);

const issuesOf = (facts: AuditFacts): ReviewIssue[] => [
    ...reportOf(facts).findings.map(({ rule, reasons, places }) => ({
        id: `issue_${rule}`,
        category: "compliance" as const,
        quote: places[0]?.quote ?? null,
        section: places[0]?.section ?? "Fourniture de mobilier scolaire",
        summary: auditReasonText("fr", reasons[0]!),
        explanation: auditRuleText("fr", rule).why,
        against: null,
        dismissed: false,
        rule,
    })),
    FOUND,
];

export function sampleAudit(more: Partial<AuditDetail> = {}): AuditDetail {
    const facts = more.facts ?? proposedFacts(PROPOSALS);
    return {
        document: {
            id: "audited",
            title: "Fourniture de mobilier scolaire",
            kind: "cdc",
            project: { id: "sahara", name: "Mobilier des écoles" },
        },
        status: "ready",
        confirmed: false,
        proposals: PROPOSALS,
        facts,
        report: reportOf(facts),
        incomplete: null,
        issues: issuesOf(facts),
        reviewing: false,
        locked: false,
        ...more,
    };
}

/** The audit of one document; `facts` confirmed are kept and change the report. */
export function auditHandlers() {
    let detail = sampleAudit();
    return {
        "audits.get": () => detail,
        "audits.confirm": (input: unknown) => {
            const { facts } = input as { facts: AuditFacts };
            detail = sampleAudit({ facts, confirmed: true });
        },
        "audits.again": () => {
            detail = sampleAudit({ status: "reading", report: null, issues: [] });
        },
        "knowledge.entry": (input: unknown) => ({ title: `Entry ${(input as { id: string }).id}` }),
    };
}
