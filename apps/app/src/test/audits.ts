import {
    auditReport,
    proposedFacts,
    type AuditDetail,
    type AuditFactProposals,
    type AuditFieldsFound,
    type AuditOccurrence,
    type AuditSummary,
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

const PERSON = { name: "Leïla Rahmani", email: "leila@example.com" };

export function sampleAudit(more: Partial<AuditDetail> = {}): AuditDetail {
    const facts = more.facts ?? proposedFacts(PROPOSALS);
    const report = auditReport(facts, FIELDS);
    return {
        id: "audit_1",
        name: "CDC-mobilier.pdf",
        title: "Fourniture de mobilier scolaire",
        status: "ready",
        confirmed: false,
        counts: report.counts,
        createdAt: new Date("2026-12-17T09:30:00Z"),
        createdBy: PERSON,
        proposals: PROPOSALS,
        facts,
        report,
        incomplete: null,
        canRemove: true,
        ...more,
    };
}

const summary = ({
    id,
    name,
    title,
    status,
    confirmed,
    counts,
    createdAt,
    createdBy,
}: AuditDetail): AuditSummary => ({
    id,
    name,
    title,
    status,
    confirmed,
    counts,
    createdAt,
    createdBy,
});

export const sampleAudits = (): AuditSummary[] => [
    summary(
        sampleAudit({
            id: "audit_2",
            name: "CDC-reseau.docx",
            title: null,
            status: "reading",
            counts: null,
            report: null,
        }),
    ),
    summary(sampleAudit()),
    summary(
        sampleAudit({
            id: "audit_3",
            name: "TDR-etude.pdf",
            title: "Étude de faisabilité",
            confirmed: true,
            counts: { error: 0, warning: 0, info: 0 },
        }),
    ),
    summary(
        sampleAudit({
            id: "audit_4",
            name: "scan.pdf",
            title: null,
            status: "failed",
            counts: null,
            report: null,
        }),
    ),
];

/** The audit routes, answered with samples; `facts` confirmed are kept and change the report. */
export function auditHandlers() {
    let detail = sampleAudit();
    return {
        "audits.list": () => ({ audits: sampleAudits(), next: null }),
        "audits.get": () => detail,
        "audits.create": () => ({ id: "audit_9" }),
        "audits.confirm": (input: unknown) => {
            const { facts } = input as { facts: AuditDetail["facts"] };
            detail = sampleAudit({ facts, confirmed: true });
        },
        "audits.remove": () => undefined,
        "knowledge.entry": (input: unknown) => ({ title: `Entry ${(input as { id: string }).id}` }),
    };
}
