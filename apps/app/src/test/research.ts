import type { Research, SiteCard } from "@ouvrage/shared";

const ICON = `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#1f5fa8"/><path d="M8 23 16 8l8 15z" fill="#fff"/></svg>',
)}`;

export const SITE: SiteCard = {
    url: "https://www.atlas-energie.example/fr/",
    name: "Atlas Énergie",
    title: "Atlas Énergie - Solar plants and electrical works",
    icon: ICON,
};

export const COMPANY: NonNullable<Research["company"]> = {
    name: "Atlas Énergie",
    industries: ["energy", "construction"],
    facts: {
        offers: "Solar plants, medium-voltage networks, maintenance",
        customers: "Public and private owners",
        based: "Oran; all of Algeria",
        founded: "2009",
        certifications: "ISO 9001, ISO 45001",
    },
    markdown: `Atlas Énergie designs, builds and maintains solar plants and medium-voltage networks for public and private owners in Algeria.

## Activities

- Solar plants from 1 to 60 MW: studies, supply, works, commissioning
- Medium-voltage networks and substations
- Maintenance contracts, with teams on call in Oran and Ghardaïa

## Figures

- 240 employees, 18 plants in service`,
};

/** A website that opens, read by the time it is asked about; `research` is what came of it. */
export const researchHandlers = (
    research: Research = { status: "ready", pages: ["Home", "Our services"], company: COMPANY },
) => ({
    "research.look": () => SITE,
    "research.start": () => undefined,
    "research.result": () => research,
});
