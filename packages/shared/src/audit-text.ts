import {
    auditField,
    type AuditFieldId,
    type AuditFieldType,
    type AuditReason,
    type AuditRuleId,
} from "./audit.js";
import type { Locale } from "./config.js";

/**
 * The wording of the audit's rules. It is here rather than with the app's strings because the server writes the
 * issues of a document with it, in the language of the document.
 */
type Words = {
    fields: Record<AuditFieldId, string>;
    units: Record<AuditFieldType, string>;
    reasons: Record<
        Exclude<AuditReason["type"], "revision"> | "differsLot" | "revisionThreshold" | "revisionShort",
        string
    >;
    rules: Record<AuditRuleId, { title: string; why: string }>;
};

const WORDS: Record<Locale, Words> = {
    en: {
        fields: {
            brandNamed: "Brand or product named",
            subject: "Subject",
            buyerName: "Buyer's name",
            legalReferences: "Legal references",
            awardCriteria: "Award criteria",
            priceStated: "Nature of the price",
            revisionFormula: "Revision formula",
            paymentTerms: "Payment terms",
            paymentDays: "Payment deadline",
            advancePercent: "Advance",
            performanceBondPercent: "Performance bond",
            executionPeriod: "Execution period",
            latePenalties: "Late penalties",
            penaltyCap: "Penalty ceiling",
            acceptance: "Acceptance conditions",
            termination: "Termination clause",
            disputes: "Dispute settlement",
            subcontractingPercent: "Subcontracting share",
            warrantyMonths: "Warranty",
            intellectualProperty: "Ownership of the software",
            personalDataClause: "Personal data clause",
            transferAuthorisation: "Data location or transfer authorisation",
        },
        units: {
            percent: "{{value}} %",
            days: "{{value}} days",
            months: "{{value}} months",
            number: "{{value}}",
            text: "{{value}}",
        },
        reasons: {
            missing: "Not stated anywhere: {{field}}.",
            blank: "Left blank to fill in: {{field}}.",
            above: "{{field}}: {{value}}, above the {{limit}} allowed.",
            below: "{{field}}: {{value}}, below the {{limit}} required.",
            differs: "{{field}} is given differently: {{values}}.",
            differsLot: "{{field}} is given differently for lot {{lot}}: {{values}}.",
            lacks: "{{field}}: none of {{expected}} is cited.",
            repealed: "{{field}}: cites {{found}}, repealed or wrong.",
            procedure:
                "A consultation for {{amount}} DA, above the {{threshold}} DA threshold: a call for tenders is needed.",
            revisionThreshold: "A revisable price below the award threshold.",
            revisionShort: "A revisable price for a contract of {{months}} months, under three.",
            named: "{{field}}: {{found}}, with no « or equivalent » and no compatibility reason.",
        },
        rules: {
            "LEG-001": {
                title: "Brand or product imposed",
                why: "Specifications must not point to a given product or operator (loi 23-12 art. 16). Describe the need by performance or standard, add « or equivalent », or give the compatibility reason.",
            },
            "LEG-002": {
                title: "Award criteria",
                why: "The criteria and their weighting must be stated in the cahier des charges (loi 23-12 art. 53, décret 15-247 art. 78).",
            },
            "LEG-005": {
                title: "Nature of the price",
                why: "The price must be said firm, updatable or revisable, and a revisable price needs its formula (décret 15-247 art. 95 to 97).",
            },
            "LEG-006": {
                title: "Price revision not allowed",
                why: "No revision below the award thresholds or for a contract under three months (loi 23-12 art. 75).",
            },
            "LEG-007": {
                title: "Late penalties",
                why: "The rate of the penalties and how they are calculated are compulsory clauses (décret 15-247 art. 95).",
            },
            "LEG-008": {
                title: "Penalty ceiling",
                why: "Practice caps penalties at 10 % of the contract amount.",
            },
            "LEG-009": {
                title: "Execution period",
                why: "The time to perform the contract is a compulsory clause (décret 15-247 art. 95).",
            },
            "LEG-010": {
                title: "Payment terms",
                why: "The conditions of payment are a compulsory clause (décret 15-247 art. 95).",
            },
            "LEG-011": {
                title: "Flat-rate advance",
                why: "The flat-rate advance may not exceed 15 % of the initial price.",
            },
            "LEG-012": {
                title: "Acceptance",
                why: "The conditions of acceptance are a compulsory clause (décret 15-247 art. 95).",
            },
            "LEG-013": {
                title: "Termination",
                why: "The conditions of termination are a compulsory clause (décret 15-247 art. 95).",
            },
            "LEG-014": {
                title: "Settling disputes",
                why: "How disputes are settled must be in the cahier des charges (loi 23-12 art. 87).",
            },
            "LEG-016": {
                title: "Performance bond",
                why: "Between 5 % and 10 % of the amount, for a formal procedure that lasts over three months.",
            },
            "LEG-017": {
                title: "Subcontracting",
                why: "Subcontracting may not exceed 40 % of the contract (loi 23-12 art. 82).",
            },
            "LEG-022": {
                title: "Procedure and amount",
                why: "Above the threshold (12 million DA for supplies and works, 6 million for services and studies, all taxes included), a consultation is not enough.",
            },
            "LEG-024": {
                title: "Legal references",
                why: "The contract cites the texts in force, loi 23-12 and décret 15-247, never repealed ones (loi 23-12 art. 72 and 112).",
            },
            "LEG-025": {
                title: "Buyer and subject",
                why: "The buyer and the subject must read the same everywhere in the document.",
            },
            "LEG-028": {
                title: "Payment deadline",
                why: "Payment is due within 30 days; after that, interest for late payment runs.",
            },
            "REQ-006": {
                title: "Clauses that disagree",
                why: "Two clauses that disagree open a dispute about which one applies.",
            },
            "IT-001": {
                title: "Ownership of the software",
                why: "Software developed to order needs a clause saying who owns it and what the buyer may do with it.",
            },
            "IT-009": {
                title: "Equipment warranty",
                why: "Equipment needs a warranty period, with when it starts and what it covers.",
            },
            "DAT-001": {
                title: "Personal data clause",
                why: "A contractor that handles personal data must be bound by a written clause (loi 18-07).",
            },
            "DAT-002": {
                title: "Personal data abroad",
                why: "Personal data hosted abroad needs the ANPDP's authorisation (loi 18-07).",
            },
        },
    },
    fr: {
        fields: {
            brandNamed: "Marque ou produit cité",
            subject: "Objet",
            buyerName: "Nom du service contractant",
            legalReferences: "Visas juridiques",
            awardCriteria: "Critères d'attribution",
            priceStated: "Nature du prix",
            revisionFormula: "Formule de révision",
            paymentTerms: "Modalités de paiement",
            paymentDays: "Délai de paiement",
            advancePercent: "Avance",
            performanceBondPercent: "Caution de bonne exécution",
            executionPeriod: "Délai d'exécution",
            latePenalties: "Pénalités de retard",
            penaltyCap: "Plafond des pénalités",
            acceptance: "Conditions de réception",
            termination: "Clause de résiliation",
            disputes: "Règlement des litiges",
            subcontractingPercent: "Part sous-traitée",
            warrantyMonths: "Garantie",
            intellectualProperty: "Propriété du logiciel",
            personalDataClause: "Clause sur les données personnelles",
            transferAuthorisation: "Localisation des données ou autorisation de transfert",
        },
        units: {
            percent: "{{value}} %",
            days: "{{value}} jours",
            months: "{{value}} mois",
            number: "{{value}}",
            text: "{{value}}",
        },
        reasons: {
            missing: "Indiqué nulle part : {{field}}.",
            blank: "Laissé en blanc à compléter : {{field}}.",
            above: "{{field}} : {{value}}, au-delà des {{limit}} permis.",
            below: "{{field}} : {{value}}, en deçà des {{limit}} requis.",
            differs: "{{field}} est donné de façons différentes : {{values}}.",
            differsLot: "{{field}} est donné de façons différentes pour le lot {{lot}} : {{values}}.",
            lacks: "{{field}} : aucun de ces textes n'est cité : {{expected}}.",
            repealed: "{{field}} : cite {{found}}, abrogé ou erroné.",
            procedure:
                "Une consultation pour {{amount}} DA, au-delà du seuil de {{threshold}} DA : il faut un appel d'offres.",
            revisionThreshold: "Un prix révisable sous le seuil de passation.",
            revisionShort: "Un prix révisable pour un marché de {{months}} mois, moins de trois.",
            named: "{{field}} : {{found}}, sans « ou équivalent » ni raison de compatibilité.",
        },
        rules: {
            "LEG-001": {
                title: "Marque ou produit imposé",
                why: "Les spécifications ne doivent pas être orientées vers un produit ou un opérateur déterminé (loi 23-12 art. 16). Décrivez le besoin par performances ou par normes, ajoutez « ou équivalent », ou donnez la raison de compatibilité.",
            },
            "LEG-002": {
                title: "Critères d'attribution",
                why: "Les critères et leur pondération doivent figurer dans le cahier des charges (loi 23-12 art. 53, décret 15-247 art. 78).",
            },
            "LEG-005": {
                title: "Nature du prix",
                why: "Le prix doit être dit ferme, actualisable ou révisable, et un prix révisable a besoin de sa formule (décret 15-247 art. 95 à 97).",
            },
            "LEG-006": {
                title: "Révision du prix interdite",
                why: "Pas de révision sous les seuils de passation ni pour un marché de moins de trois mois (loi 23-12 art. 75).",
            },
            "LEG-007": {
                title: "Pénalités de retard",
                why: "Le taux des pénalités et leur mode de calcul sont des clauses obligatoires (décret 15-247 art. 95).",
            },
            "LEG-008": {
                title: "Plafond des pénalités",
                why: "La pratique plafonne les pénalités à 10 % du montant du marché.",
            },
            "LEG-009": {
                title: "Délai d'exécution",
                why: "Le délai d'exécution est une clause obligatoire (décret 15-247 art. 95).",
            },
            "LEG-010": {
                title: "Modalités de paiement",
                why: "Les conditions de règlement sont une clause obligatoire (décret 15-247 art. 95).",
            },
            "LEG-011": {
                title: "Avance forfaitaire",
                why: "L'avance forfaitaire ne peut dépasser 15 % du prix initial.",
            },
            "LEG-012": {
                title: "Réception",
                why: "Les conditions de réception sont une clause obligatoire (décret 15-247 art. 95).",
            },
            "LEG-013": {
                title: "Résiliation",
                why: "Les conditions de résiliation sont une clause obligatoire (décret 15-247 art. 95).",
            },
            "LEG-014": {
                title: "Règlement des litiges",
                why: "Le mode de règlement des litiges doit figurer dans le cahier des charges (loi 23-12 art. 87).",
            },
            "LEG-016": {
                title: "Caution de bonne exécution",
                why: "Entre 5 % et 10 % du montant, pour une procédure formelle de plus de trois mois.",
            },
            "LEG-017": {
                title: "Sous-traitance",
                why: "La sous-traitance ne peut dépasser 40 % du marché (loi 23-12 art. 82).",
            },
            "LEG-022": {
                title: "Procédure et montant",
                why: "Au-dessus du seuil (12 millions de DA pour les fournitures et travaux, 6 millions pour les services et études, TTC), une consultation ne suffit pas.",
            },
            "LEG-024": {
                title: "Visas juridiques",
                why: "Le marché vise les textes en vigueur, la loi 23-12 et le décret 15-247, jamais des textes abrogés (loi 23-12 art. 72 et 112).",
            },
            "LEG-025": {
                title: "Service contractant et objet",
                why: "Le service contractant et l'objet doivent se lire de la même façon partout dans le document.",
            },
            "LEG-028": {
                title: "Délai de paiement",
                why: "Le paiement est dû sous 30 jours ; au-delà, des intérêts moratoires courent.",
            },
            "REQ-006": {
                title: "Clauses contradictoires",
                why: "Deux clauses qui se contredisent ouvrent un litige sur celle qui s'applique.",
            },
            "IT-001": {
                title: "Propriété du logiciel",
                why: "Un logiciel développé sur commande a besoin d'une clause qui dit à qui il appartient et ce que l'acheteur peut en faire.",
            },
            "IT-009": {
                title: "Garantie du matériel",
                why: "Le matériel a besoin d'une durée de garantie, avec son point de départ et ce qu'elle couvre.",
            },
            "DAT-001": {
                title: "Clause sur les données personnelles",
                why: "Un titulaire qui traite des données personnelles doit être lié par une clause écrite (loi 18-07).",
            },
            "DAT-002": {
                title: "Données personnelles à l'étranger",
                why: "Des données personnelles hébergées à l'étranger demandent l'autorisation de l'ANPDP (loi 18-07).",
            },
        },
    },
};

const fill = (text: string, values: Record<string, string>) =>
    text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => values[name] ?? "");

export const auditRuleText = (locale: Locale, rule: AuditRuleId) => WORDS[locale].rules[rule];

/** One reason a rule is broken, as a sentence. */
export function auditReasonText(locale: Locale, reason: AuditReason): string {
    const { fields, units, reasons } = WORDS[locale];
    const number = (value: number) => new Intl.NumberFormat(locale).format(value);
    const list = (values: string[], type: "conjunction" | "disjunction" = "conjunction") =>
        new Intl.ListFormat(locale, { type }).format(values);
    /** A value of a field in its unit: "20 %", "45 days". */
    const valueOf = (field: AuditFieldId, value: number | string) =>
        fill(units[auditField(field).type], { value: typeof value === "number" ? number(value) : value });
    switch (reason.type) {
        case "missing":
        case "blank":
            return fill(reasons[reason.type], { field: fields[reason.field] });
        case "above":
        case "below":
            return fill(reasons[reason.type], {
                field: fields[reason.field],
                value: valueOf(reason.field, reason.value),
                limit: valueOf(reason.field, reason.limit),
            });
        case "differs":
            return fill(reason.lot ? reasons.differsLot : reasons.differs, {
                field: fields[reason.field],
                lot: reason.lot ?? "",
                values: list(
                    reason.values.map((value) =>
                        valueOf(reason.field, Number.isNaN(Number(value)) ? value : Number(value)),
                    ),
                ),
            });
        case "lacks":
            return fill(reasons.lacks, {
                field: fields[reason.field],
                expected: list(reason.expected, "disjunction"),
            });
        case "repealed":
        case "named":
            return fill(reasons[reason.type], { field: fields[reason.field], found: list(reason.found) });
        case "procedure":
            return fill(reasons.procedure, {
                amount: number(reason.amount),
                threshold: number(reason.threshold),
            });
        case "revision":
            return reason.aboveThreshold
                ? fill(reasons.revisionShort, { months: number(reason.durationMonths) })
                : reasons.revisionThreshold;
    }
}
