import { z } from "zod";

/** Admins manage the workspace and its people; members write documents. */
export const MEMBER_ROLES = ["admin", "member"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const INDUSTRIES = [
    "public",
    "banking",
    "energy",
    "telecom",
    "construction",
    "manufacturing",
    "health",
    "education",
    "software",
    "consulting",
    "transport",
    "retail",
    "agriculture",
    "other",
] as const;
export type Industry = (typeof INDUSTRIES)[number];

export const TEAM_SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"] as const;
export type TeamSize = (typeof TEAM_SIZES)[number];

export const GOALS = ["speed", "standards", "tenders", "quality", "collaboration"] as const;
export type Goal = (typeof GOALS)[number];

export const SOURCES = ["search", "colleague", "social", "event", "partner", "other"] as const;
export type Source = (typeof SOURCES)[number];

/**
 * A preset is the ruleset a workspace's documents follow (`rules`, written for the drafting agent)
 * and the look they are drafted in. Its name and description are translated in the app.
 */
export const PRESETS = {
    procurement: {
        font: "serif",
        accent: "#1f5fa8",
        numbering: "legal",
        rules: [
            "Follow the structure public buyers expect: object, scope, lots, deliverables, deadlines.",
            "Number every article and keep the wording formal and unambiguous.",
            "Include every clause a tender cannot do without, and say when one is missing.",
        ],
    },
    corporate: {
        font: "sans",
        accent: "#42474c",
        numbering: "decimal",
        rules: [
            "Write requirements in the ISO/IEC/IEEE 29148 style: one need per statement, uniquely numbered.",
            "Make every requirement testable and trace it to a business goal.",
            "Include sections for scope, stakeholders, constraints and acceptance.",
        ],
    },
    product: {
        font: "sans",
        accent: "#5b4fd6",
        numbering: "none",
        rules: [
            "Start with the problem, the goals and the success metrics.",
            "Describe behaviour as user stories with acceptance criteria.",
            "Keep sections short and plain, and leave open questions visible.",
        ],
    },
} as const;
export type PresetId = keyof typeof PRESETS;
export const PRESET_IDS = Object.keys(PRESETS) as PresetId[];

/** Ouvrage's built-in presets, the company's own templates, or both. */
export const STANDARDS_SOURCES = ["builtin", "custom", "mixed"] as const;
export type StandardsSource = (typeof STANDARDS_SOURCES)[number];

export const ORGANIZATION_NAME_MAX = 120;
export const JOB_TITLE_MAX = 120;
export const INVITES_PER_REQUEST = 20;
export const INVITATION_DAYS = 7;

export const isEmail = (value: string) => z.email().safeParse(value).success;

export const organizationNameSchema = z.string().trim().min(1).max(ORGANIZATION_NAME_MAX);
export const jobTitleSchema = z.string().trim().min(1).max(JOB_TITLE_MAX);

export const organizationProfileSchema = z
    .object({
        industries: z.array(z.enum(INDUSTRIES)).min(1).max(INDUSTRIES.length),
        teamSize: z.enum(TEAM_SIZES),
        goal: z.enum(GOALS),
        source: z.enum(SOURCES).nullable(),
        standards: z.enum(STANDARDS_SOURCES),
        preset: z.enum(PRESET_IDS as [PresetId, ...PresetId[]]).nullable(),
    })
    .refine((profile) => (profile.standards === "custom") === (profile.preset === null), {
        message: "a preset is chosen unless the workspace starts from its own templates",
        path: ["preset"],
    });
export type OrganizationProfileInput = z.infer<typeof organizationProfileSchema>;

export const onboardingSchema = z.object({
    name: organizationNameSchema,
    jobTitle: jobTitleSchema,
    profile: organizationProfileSchema,
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;
