import type { AuditOccurrence } from "@ouvrage/shared";
import type { SeedProject } from "./seed-projects.js";

const MOBILIER = `# Fourniture de mobilier scolaire

## Article 1 : Objet de la consultation

La présente consultation a pour objet la fourniture de 600 tables et 1 200 chaises pour les écoles primaires de la commune de Bir El Djir.

## Article 2 : Service contractant

Le service contractant est l'Assemblée populaire communale de Bir El Djir, wilaya d'Oran.

## Article 3 : Références réglementaires

La présente consultation est passée en application de la loi n° 23-12 du 5 août 2023 fixant les règles générales relatives aux marchés publics.

Elle est également régie par le décret présidentiel n° 15-247 du 16 septembre 2015.

## Article 4 : Mode de passation et montant

Le marché est passé selon la procédure de consultation. Le montant estimé est de 9 500 000 DA TTC.

## Article 5 : Critères d'évaluation

Offre financière : 60 points. Délai de livraison : 25 points. Garantie : 15 points.

## Article 6 : Délai d'exécution

Le délai d'exécution est fixé à 60 jours à compter de l'ordre de service.

## Article 7 : Prix

Les prix sont fermes et non révisables.

## Article 8 : Avance et paiement

Une avance forfaitaire de 20 % du montant du marché peut être accordée au titulaire.

Le paiement intervient par virement dans un délai de 45 jours à compter de la réception de la facture.

## Article 9 : Caution de bonne exécution

Le titulaire constitue une caution de bonne exécution de 5 % du montant du marché.

## Article 10 : Pénalités de retard

En cas de retard, une pénalité de 1/1000 du montant du marché par jour de retard est appliquée.

Le montant total des pénalités ne peut excéder 15 % du montant du marché.

## Article 11 : Livraison et réception

Les fournitures sont livrées dans les écoles désignées dans un délai de trois mois.

La réception provisoire est prononcée par procès-verbal après vérification des quantités et de la conformité.

## Article 12 : Résiliation

Le service contractant peut résilier le marché après une mise en demeure restée sans effet pendant 10 jours.
`;

const at = (value: string | number | null, quote: string, section: string): AuditOccurrence => ({
    value,
    quote,
    section,
    lot: null,
});

const LEILA = "leila@example.com";

/** A cahier des charges with what a reader would catch: two periods, limits passed, no disputes clause. */
export const FURNITURE_PROJECTS: SeedProject[] = [
    {
        name: "Mobilier des écoles de Bir El Djir",
        client: "APC de Bir El Djir",
        brief: "La commune équipe ses écoles primaires avant la rentrée. Elle a écrit son cahier des charges et nous demande de le vérifier avant de consulter les fournisseurs.",
        by: LEILA,
        daysAgo: 2.2,
        people: [LEILA, "karim@example.com"],
        documents: [
            {
                title: "Fourniture de mobilier scolaire",
                kind: "cdc",
                versions: [{ by: LEILA, daysAgo: 2, markdown: MOBILIER }],
                audit: {
                    file: "CDC-mobilier-scolaire.pdf",
                    locale: "fr",
                    proposals: {
                        buyer: {
                            value: "administration",
                            quote: "l'Assemblée populaire communale de Bir El Djir",
                        },
                        nature: { value: "supplies", quote: "la fourniture de 600 tables et 1 200 chaises" },
                        amount: { value: 9_500_000, quote: "Le montant estimé est de 9 500 000 DA TTC." },
                        procedure: {
                            value: "consultation",
                            quote: "Le marché est passé selon la procédure de consultation.",
                        },
                        durationMonths: {
                            value: 2,
                            quote: "Le délai d'exécution est fixé à 60 jours à compter de l'ordre de service.",
                        },
                        priceType: { value: "firm", quote: "Les prix sont fermes et non révisables." },
                        personalData: { value: false, quote: null },
                        hostingAbroad: { value: false, quote: null },
                        customSoftware: { value: false, quote: null },
                        hardware: { value: false, quote: null },
                    },
                    fields: {
                        subject: [
                            at(
                                "Fourniture de 600 tables et 1 200 chaises",
                                "La présente consultation a pour objet la fourniture de 600 tables et 1 200 chaises pour les écoles primaires de la commune de Bir El Djir.",
                                "Article 1 : Objet de la consultation",
                            ),
                        ],
                        buyerName: [
                            at(
                                "Assemblée populaire communale de Bir El Djir",
                                "Le service contractant est l'Assemblée populaire communale de Bir El Djir, wilaya d'Oran.",
                                "Article 2 : Service contractant",
                            ),
                        ],
                        legalReferences: [
                            at(
                                "loi n° 23-12",
                                "loi n° 23-12 du 5 août 2023",
                                "Article 3 : Références réglementaires",
                            ),
                            at(
                                "décret présidentiel n° 15-247",
                                "décret présidentiel n° 15-247 du 16 septembre 2015",
                                "Article 3 : Références réglementaires",
                            ),
                        ],
                        awardCriteria: [
                            at(
                                "Offre financière : 60 points",
                                "Offre financière : 60 points. Délai de livraison : 25 points. Garantie : 15 points.",
                                "Article 5 : Critères d'évaluation",
                            ),
                        ],
                        priceStated: [
                            at(
                                "fermes et non révisables",
                                "Les prix sont fermes et non révisables.",
                                "Article 7 : Prix",
                            ),
                        ],
                        executionPeriod: [
                            at(
                                60,
                                "Le délai d'exécution est fixé à 60 jours à compter de l'ordre de service.",
                                "Article 6 : Délai d'exécution",
                            ),
                            at(
                                90,
                                "Les fournitures sont livrées dans les écoles désignées dans un délai de trois mois.",
                                "Article 11 : Livraison et réception",
                            ),
                        ],
                        advancePercent: [
                            at(
                                20,
                                "Une avance forfaitaire de 20 % du montant du marché peut être accordée au titulaire.",
                                "Article 8 : Avance et paiement",
                            ),
                        ],
                        paymentTerms: [
                            at(
                                "par virement après réception de la facture",
                                "Le paiement intervient par virement dans un délai de 45 jours à compter de la réception de la facture.",
                                "Article 8 : Avance et paiement",
                            ),
                        ],
                        paymentDays: [
                            at(
                                45,
                                "Le paiement intervient par virement dans un délai de 45 jours à compter de la réception de la facture.",
                                "Article 8 : Avance et paiement",
                            ),
                        ],
                        performanceBondPercent: [
                            at(
                                5,
                                "Le titulaire constitue une caution de bonne exécution de 5 % du montant du marché.",
                                "Article 9 : Caution de bonne exécution",
                            ),
                        ],
                        latePenalties: [
                            at(
                                "1/1000 du montant par jour de retard",
                                "En cas de retard, une pénalité de 1/1000 du montant du marché par jour de retard est appliquée.",
                                "Article 10 : Pénalités de retard",
                            ),
                        ],
                        penaltyCap: [
                            at(
                                15,
                                "Le montant total des pénalités ne peut excéder 15 % du montant du marché.",
                                "Article 10 : Pénalités de retard",
                            ),
                        ],
                        acceptance: [
                            at(
                                "réception provisoire par procès-verbal",
                                "La réception provisoire est prononcée par procès-verbal après vérification des quantités et de la conformité.",
                                "Article 11 : Livraison et réception",
                            ),
                        ],
                        termination: [
                            at(
                                "résiliation après mise en demeure",
                                "Le service contractant peut résilier le marché après une mise en demeure restée sans effet pendant 10 jours.",
                                "Article 12 : Résiliation",
                            ),
                        ],
                    },
                },
            },
        ],
    },
];
