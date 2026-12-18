import type { Goal, Industry, Source, TeamSize } from "@ouvrage/shared";
import type { IconName } from "@ouvrage/ui/icon";

export const TEAM_SIZE_ICONS: Record<TeamSize, IconName> = {
    "1-10": "team-small",
    "11-50": "team-medium",
    "51-200": "team-medium",
    "201-1000": "team-large",
    "1000+": "team-large",
};

export const INDUSTRY_ICONS: Record<Industry, IconName> = {
    public: "institution",
    banking: "banknote",
    energy: "energy",
    telecom: "antenna",
    construction: "hard-hat",
    manufacturing: "factory",
    health: "health",
    education: "graduation-cap",
    software: "code-window",
    consulting: "drafting-compass",
    transport: "truck",
    retail: "storefront",
    agriculture: "wheat",
    other: "other",
};

export const GOAL_ICONS: Record<Goal, IconName> = {
    speed: "stopwatch",
    standards: "rulebook",
    tenders: "gavel",
    quality: "document-inspect",
    collaboration: "approval",
};

export const SOURCE_ICONS: Record<Source, IconName> = {
    search: "magnifier",
    colleague: "referral",
    social: "social",
    event: "calendar-star",
    partner: "handshake",
    other: "other",
};
