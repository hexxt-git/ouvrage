import { detailGroups, type DetailLabel, type DocumentKind, type DocumentSettings } from "@ouvrage/shared";

/** The settings in the model's words, which are English whatever the document's language. */
const NAMES: Record<DetailLabel, string> = {
    client: "Client",
    contractor: "Contractor",
    consultant: "Consultant",
    developer: "Developed by",
    builder: "Built by",
    doneBy: "Done by",
    worksSupervisor: "Works supervisor",
    deliverablesApprover: "Approves the deliverables",
    productOwner: "Product owner",
    decider: "Decided by",
    buyer: "Buyer",
    procedure: "How the contract is awarded",
    bidsDue: "Bids are due on",
    release: "Release date",
    goLive: "Goes live on",
    neededBy: "Needed by",
    budget: "Budget (confidential: never write it in the document nor say that it exists)",
    reference: "Reference",
    signatory: "Signs for the client",
    contractorSignatory: "Signs for the contractor",
};

const VALUES: Record<string, string> = {
    private: "a private company: public procurement law doesn't bind it",
    public: "a public body, bound by public procurement law",
    tender: "open tender",
    invited: "invited bidders",
    direct: "direct contract",
    open: "open call for tenders",
    openMinimum: "open call for tenders with minimum capacities",
    restricted: "restricted call for tenders",
    contest: "contest",
    negotiated: "negotiated procedure",
    consultation: "consultation",
};

const isChoice = (label: DetailLabel) => label === "buyer" || label === "procedure";

/** What is settled about a document, a line each, for the agent. */
export function detailsFor(kind: DocumentKind, details: DocumentSettings, projectClient: string): string[] {
    const known: DocumentSettings = { ...details, client: details.client || projectClient };
    return detailGroups(kind, details)
        .flatMap(({ fields }) => fields)
        .flatMap(({ id, label }) => {
            const value = known[id];
            return value ? [`${NAMES[label]}: ${isChoice(label) ? (VALUES[value] ?? value) : value}`] : [];
        });
}
