import { z } from "zod";
import type { DocumentKind } from "./documents.js";

/** What is settled about a document besides its text: between whom it is, how the work is awarded, who signs. */
export const DETAIL_IDS = [
    "client",
    "contractor",
    "supervisor",
    "owner",
    "buyer",
    "procedure",
    "dueOn",
    "budget",
    "reference",
    "signatory",
    "contractorSignatory",
] as const;
export type DetailId = (typeof DETAIL_IDS)[number];

/** Only what was filled in. Dates are like 2027-01-15; choices hold one of `detailChoices`. */
export type DocumentSettings = Partial<Record<DetailId, string>>;

export const DETAIL_MAX = 200;

export const BUYERS = ["private", "public"] as const;
/** A public buyer chooses among those of the law, a private one as it likes. */
export const PROCEDURES = {
    private: ["tender", "invited", "direct"],
    public: ["open", "openMinimum", "restricted", "contest", "negotiated", "consultation"],
} as const;

/** What a field is called, which depends on the kind of document. */
export type DetailLabel =
    | "client"
    | "contractor"
    | "consultant"
    | "developer"
    | "builder"
    | "doneBy"
    | "worksSupervisor"
    | "deliverablesApprover"
    | "productOwner"
    | "decider"
    | "buyer"
    | "procedure"
    | "bidsDue"
    | "release"
    | "goLive"
    | "neededBy"
    | "budget"
    | "reference"
    | "signatory"
    | "contractorSignatory";

export type DetailField = {
    id: DetailId;
    label: DetailLabel;
    /** Shown above the text at all times. */ pinned?: true;
};
export type DetailGroup = { id: "parties" | "award" | "planning" | "signing"; fields: DetailField[] };

const field = (id: DetailId, label: DetailLabel, pinned?: true): DetailField => ({
    id,
    label,
    ...(pinned && { pinned }),
});

const SIGNING: DetailGroup = {
    id: "signing",
    fields: [
        field("reference", "reference"),
        field("signatory", "signatory"),
        field("contractorSignatory", "contractorSignatory"),
    ],
};
const FILED: DetailGroup = { id: "signing", fields: [field("reference", "reference")] };

/** Nobody bids once it is known who does the work. */
const award = (known: boolean): DetailGroup => ({
    id: "award",
    fields: [
        field("buyer", "buyer"),
        ...(known ? [] : [field("procedure", "procedure", true), field("dueOn", "bidsDue", true)]),
        field("budget", "budget"),
    ],
});

/** The settings a kind of document has, in order, given those already filled in. */
export function detailGroups(kind: DocumentKind, { contractor }: DocumentSettings): DetailGroup[] {
    const known = Boolean(contractor);
    switch (kind) {
        case "cdc":
            return [
                {
                    id: "parties",
                    fields: [
                        field("client", "client", true),
                        field("contractor", "contractor", true),
                        field("supervisor", "worksSupervisor", known || undefined),
                    ],
                },
                award(known),
                SIGNING,
            ];
        case "tdr":
            return [
                {
                    id: "parties",
                    fields: [
                        field("client", "client", true),
                        field("contractor", "consultant", true),
                        field("supervisor", "deliverablesApprover", known || undefined),
                    ],
                },
                award(known),
                SIGNING,
            ];
        case "prd":
            return [
                {
                    id: "parties",
                    fields: [
                        field("client", "client", true),
                        field("owner", "productOwner", true),
                        field("contractor", "builder", true),
                    ],
                },
                { id: "planning", fields: [field("dueOn", "release", true)] },
                FILED,
            ];
        case "brd":
            return [
                {
                    id: "parties",
                    fields: [field("client", "client", true), field("owner", "decider", true)],
                },
                {
                    id: "planning",
                    fields: [field("dueOn", "neededBy", true), field("budget", "budget", true)],
                },
                FILED,
            ];
        case "srs":
        case "frd":
            return [
                {
                    id: "parties",
                    fields: [
                        field("client", "client", true),
                        field("contractor", "developer", true),
                        field("owner", "productOwner", true),
                    ],
                },
                { id: "planning", fields: [field("dueOn", "goLive", true)] },
                SIGNING,
            ];
        default:
            return [
                {
                    id: "parties",
                    fields: [field("client", "client", true), field("contractor", "doneBy", true)],
                },
                { id: "planning", fields: [field("dueOn", "neededBy", true)] },
                FILED,
            ];
    }
}

/** What a field is chosen among; null where it is written. */
export const detailChoices = (id: DetailId, { buyer }: DocumentSettings): readonly string[] | null =>
    id === "buyer"
        ? BUYERS
        : id === "procedure"
          ? PROCEDURES[buyer === "public" ? "public" : "private"]
          : null;

/** The settings once one has changed: a procedure the new buyer can't follow goes. */
export function withDetail(details: DocumentSettings, id: DetailId, value: string): DocumentSettings {
    const next: DocumentSettings = { ...details };
    delete next[id];
    if (value) next[id] = value;
    if (next.procedure && !detailChoices("procedure", next)!.includes(next.procedure)) delete next.procedure;
    return next;
}

export const documentDetailSchema = z
    .object({
        id: z.string().min(1).max(100),
        field: z.enum(DETAIL_IDS),
        /** Empty to clear it. */
        value: z.string().trim().max(DETAIL_MAX),
    })
    .refine(
        ({ field, value }) =>
            !value ||
            (field === "dueOn"
                ? z.iso.date().safeParse(value).success
                : field === "buyer"
                  ? (BUYERS as readonly string[]).includes(value)
                  : field !== "procedure" ||
                    Object.values(PROCEDURES).some((list) => (list as readonly string[]).includes(value))),
        { path: ["value"] },
    );
