import type { DetailId } from "./details.js";
import type { ProjectDocument } from "./documents.js";
import type { ExportFormat } from "./editor.js";
import type { Person, Project } from "./projects.js";

export type DocumentRef = Pick<ProjectDocument, "id" | "title" | "kind"> & {
    project: Pick<Project, "id" | "name">;
};

/** Takes the person to another document, with a request written for them to send there. */
export type OpenOffer = {
    type: "open";
    document: DocumentRef;
    prompt: string;
    /** Why it is offered, when nothing beside it says so; else empty. */
    reason: string;
};

/** What a button under an answer does. Nothing happens before a person presses it. */
export type Offer =
    | OpenOffer
    /** Begins another document of the project, with its first question answered by `prompt`, to be checked. */
    | { type: "create"; title: string; prompt: string }
    /** Sends the document for review. */
    | { type: "submit" }
    | { type: "export"; format: ExportFormat }
    | { type: "detail"; field: DetailId; value: string }
    /** Keeps something in the knowledge base. */
    | { type: "note"; title: string; markdown: string }
    /** Sends a question of the document's list, as it is worded, to colleagues. */
    | { type: "send"; prompt: string; to: Person[] };
export type OfferType = Offer["type"];

/** `done` is for what would happen twice if it were pressed again. */
export type AssistantAction = { id: string; done?: boolean } & Offer;

export type ComparedPassage = { section: string; quote: string };
export const FINDING_TYPES = ["contradiction", "overlap", "gap"] as const;
export type Finding = {
    type: (typeof FINDING_TYPES)[number];
    summary: string;
    /** In the document at hand, word for word; null when it is what lacks it. */
    here: ComparedPassage | null;
    /** In another one, named by its id; null when that is what lacks it. */
    there: (ComparedPassage & { document: string }) | null;
};
/** The document at hand against others. */
export type Comparison = { documents: DocumentRef[]; findings: Finding[] };
