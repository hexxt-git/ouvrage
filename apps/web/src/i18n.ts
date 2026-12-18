import type { Locale } from "@ouvrage/shared";

export const copy = {
    en: {
        title: "Ouvrage: requirement documents for enterprise teams",
        description: "Write, review and keep PRDs, BRDs and specifications in one place.",
        headline: "Requirement documents, written and kept together.",
        lede: "PRDs, BRDs, SRSs and functional specs: draft them with an agent, review them with your team, and keep every version in one place.",
        cta: "Open the app",
        other: "Français",
    },
    fr: {
        title: "Ouvrage : les documents d’exigences des équipes en entreprise",
        description: "Rédigez, relisez et conservez PRD, BRD et spécifications au même endroit.",
        headline: "Vos documents d’exigences, rédigés et rassemblés.",
        lede: "PRD, BRD, SRS et spécifications fonctionnelles : rédigez-les avec un agent, relisez-les en équipe et gardez chaque version au même endroit.",
        cta: "Ouvrir l’application",
        other: "English",
    },
} satisfies Record<Locale, Record<string, string>>;
