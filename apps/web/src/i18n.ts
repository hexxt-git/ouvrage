import type { Locale } from "@ouvrage/shared";

export const copy = {
    en: {
        title: "Ouvrage: requirement documents for enterprise teams",
        description: "Write, review and keep PRDs, BRDs and specifications in one place.",
        headline: "Requirement document creation and management software",
        lede: "PRDs, BRDs, SRSs and functional specs: draft them with an agent, review them with your team, and keep every version in one place.",
        cta: "Open the app",
        other: "Français",
    },
    fr: {
        title: "Ouvrage : les cahiers des charges des équipes en entreprise",
        description: "Rédigez, relisez et conservez cahiers des charges et spécifications au même endroit.",
        headline: "Logiciel de création et de gestion de cahiers des charges",
        lede: "Cahiers des charges, termes de référence et spécifications fonctionnelles : rédigez-les avec un agent, relisez-les en équipe et gardez chaque version au même endroit.",
        cta: "Ouvrir l’application",
        other: "English",
    },
} satisfies Record<Locale, Record<string, string>>;
