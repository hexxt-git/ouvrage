import type { Callout, DocumentKind, DocumentStatus } from "@ouvrage/shared";

export type Language = "en" | "fr";

type Wording = {
    kinds: Record<DocumentKind, string>;
    statuses: Record<DocumentStatus, string>;
    /** In the header of every page until the document is approved. */
    mentions: Record<Exclude<DocumentStatus, "approved">, string>;
    notApproved: string;
    contents: string;
    callouts: Record<Callout, string>;
    /** In place of an image that couldn't be put in the file. */
    noImage: string;
    project: string;
    client: string;
    contractor: string;
    reference: string;
    date: string;
    version: string;
    status: string;
    signatures: string;
    place: string;
    forParty: (name: string) => string;
    preparedBy: string;
    approvedBy: string;
    name: string;
    role: string;
    stamp: string;
};

const BLANK = "…".repeat(14);

export const WORDING: Record<Language, Wording> = {
    en: {
        kinds: {
            cdc: "Cahier des charges",
            tdr: "Terms of reference",
            prd: "Product requirements (PRD)",
            brd: "Business requirements (BRD)",
            srs: "Software specification (SRS)",
            frd: "Functional specification (FRD)",
            other: "Document",
        },
        statuses: { draft: "Draft", review: "In review", approved: "Approved" },
        mentions: { draft: "Draft", review: "Draft in review" },
        notApproved: "This document has not been approved yet.",
        contents: "Contents",
        callouts: { note: "Note", important: "Important", warning: "Warning" },
        noImage: "Image not included",
        project: "Project",
        client: "Client",
        contractor: "Done by",
        reference: "Reference",
        date: "Date",
        version: "Version",
        status: "Status",
        signatures: "Signatures",
        place: `Signed in ${BLANK}, on ${BLANK}`,
        forParty: (name) => `For ${name}`,
        preparedBy: "Prepared by",
        approvedBy: "Approved by",
        name: "Full name:",
        role: "Position:",
        stamp: "Signature and stamp:",
    },
    fr: {
        kinds: {
            cdc: "Cahier des charges",
            tdr: "Termes de référence",
            prd: "Exigences produit (PRD)",
            brd: "Exigences métier (BRD)",
            srs: "Spécification logicielle (SRS)",
            frd: "Spécification fonctionnelle (FRD)",
            other: "Document",
        },
        statuses: { draft: "Brouillon", review: "En relecture", approved: "Approuvé" },
        mentions: { draft: "Brouillon", review: "Brouillon en relecture" },
        notApproved: "Ce document n’est pas encore approuvé.",
        contents: "Table des matières",
        callouts: { note: "Remarque", important: "Important", warning: "Attention" },
        noImage: "Image non incluse",
        project: "Projet",
        client: "Client",
        contractor: "Réalisé par",
        reference: "Référence",
        date: "Date",
        version: "Version",
        status: "Statut",
        signatures: "Signatures",
        place: `Fait à ${BLANK}, le ${BLANK}`,
        forParty: (name) => `Pour ${name}`,
        preparedBy: "Établi par",
        approvedBy: "Approuvé par",
        name: "Nom et prénom\u00a0:",
        role: "Qualité\u00a0:",
        stamp: "Signature et cachet\u00a0:",
    },
};

export const longDate = (date: Date, locale: Language) =>
    new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
        dateStyle: "long",
        timeZone: "Africa/Algiers",
    }).format(date);
