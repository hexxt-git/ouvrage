import { cn } from "../libs/cn";

const ICONS = {
    add: "icon-add size-4.5",
    info: "icon-info size-3.5",
    sun: "icon-sun size-4.5",
    moon: "icon-moon size-4.5",
    monitor: "icon-monitor size-4.5",
    search: "icon-search size-6",
    "document-search": "icon-document-search size-[19px]",
    "element-4": "icon-element-4 size-[19px]",
    "document-text": "icon-document-text size-[19px]",
    folder: "icon-folder size-4",
    book: "icon-book size-[19px]",
    people: "icon-people size-[19px]",
    logs: "icon-logs size-[19px]",
    setting: "icon-setting size-[19px]",
    "chevron-down": "icon-chevron-down size-4.5",
    "chevron-up-down": "icon-chevron-up-down size-4.5",
    logout: "icon-logout size-[19px]",
    check: "icon-check size-4",
    building: "icon-building size-[19px]",
    more: "icon-more size-5",
    "document-flowchart": "icon-document-flowchart size-6",
    institution: "icon-institution size-6",
    banknote: "icon-banknote size-6",
    energy: "icon-energy size-6",
    antenna: "icon-antenna size-6",
    "hard-hat": "icon-hard-hat size-6",
    factory: "icon-factory size-6",
    health: "icon-health size-6",
    "graduation-cap": "icon-graduation-cap size-6",
    "code-window": "icon-code-window size-6",
    "drafting-compass": "icon-drafting-compass size-6",
    truck: "icon-truck size-6",
    storefront: "icon-storefront size-6",
    wheat: "icon-wheat size-6",
    other: "icon-other size-6",
    stopwatch: "icon-stopwatch size-6",
    rulebook: "icon-rulebook size-6",
    gavel: "icon-gavel size-6",
    "document-inspect": "icon-document-inspect size-6",
    approval: "icon-approval size-6",
    magnifier: "icon-magnifier size-6",
    referral: "icon-referral size-6",
    social: "icon-social size-6",
    "calendar-star": "icon-calendar-star size-6",
    handshake: "icon-handshake size-6",
    office: "icon-office size-6",
    target: "icon-target size-6",
    megaphone: "icon-megaphone size-6",
    briefcase: "icon-briefcase size-6",
    "person-add": "icon-person-add size-6",
    envelope: "icon-envelope size-6",
    "envelope-cross": "icon-envelope-cross size-6",
    "team-small": "icon-team-small size-6",
    "team-medium": "icon-team-medium size-6",
    "team-large": "icon-team-large size-6",
} as const;

export type IconName = keyof typeof ICONS;

export const ICON_NAMES = Object.keys(ICONS) as IconName[];

/** Decorative: name the control that holds it, not the icon. */
export function Icon({ name, className }: { name: IconName; className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={cn("inline-block shrink-0 bg-current align-middle", ICONS[name], className)}
        />
    );
}
