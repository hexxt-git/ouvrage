import type { Locale } from "@ouvrage/shared";

export const copy = {
    en: {
        title: "Ouvrage: requirement documents for enterprise teams",
        description: "Write, review and keep PRDs, BRDs and specifications in one place.",
        headline: "Requirements that leave no room for doubt",
        lede: "Ouvrage interviews you, drafts the document to your company’s standards, then points out what is vague, missing or contradictory before anyone signs.",
        law: "Its knowledge of Algerian rules includes law 18-07 on personal data.",
        signUp: "Create an account",
        signIn: "Log in",
        theme: "Change theme",
        other: "Français",
        laptop: "Ouvrage’s overview on a laptop: issues found in the documents, figures and recent activity",
    },
    fr: {
        title: "Ouvrage : les cahiers des charges des équipes en entreprise",
        description: "Rédigez, relisez et conservez cahiers des charges et spécifications au même endroit.",
        headline: "Des cahiers des charges sans zone d’ombre",
        lede: "Ouvrage vous interroge, rédige le document selon les normes de votre entreprise, puis signale ce qui est vague, manquant ou contradictoire avant la signature.",
        law: "Il connaît les règles algériennes, dont la loi 18-07 sur les données personnelles.",
        signUp: "Créer un compte",
        signIn: "Se connecter",
        theme: "Changer de thème",
        other: "English",
        laptop: "Le tableau de bord d’Ouvrage sur un ordinateur portable : problèmes trouvés dans les cahiers, chiffres et activité récente",
    },
} satisfies Record<Locale, Record<string, string>>;
