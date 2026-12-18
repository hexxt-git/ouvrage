import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon, type IconName } from "@ouvrage/ui/icon";
import {
    navigationLinkClass,
    NavigationMenu,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuLinkIcon,
    NavigationMenuList,
} from "@ouvrage/ui/navigation-menu";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { toast } from "@ouvrage/ui/toast";
import { Wordmark } from "@/components/brand/wordmark";
import { Loading } from "@/components/common/loading";
import { useTRPC } from "@/trpc";
import { UserMenu, UserMenuSkeleton } from "./user-menu";

type Destination = "/overview" | "/projects" | "/team" | "/logs";
type Entry = "overview" | "projects" | "templates" | "knowledgeBase" | "team" | "logs";

/** An entry without an address isn't built yet: pressing it says so. */
const GROUPS: readonly (readonly [
    "workspace" | "team",
    readonly (readonly [Entry, IconName, Destination?])[],
])[] = [
    [
        "workspace",
        [
            ["overview", "element-4", "/overview"],
            ["projects", "document-search", "/projects"],
            ["templates", "document-text"],
            ["knowledgeBase", "book"],
        ],
    ],
    [
        "team",
        [
            ["team", "people", "/team"],
            ["logs", "logs", "/logs"],
        ],
    ],
];

function SidebarLink({
    to,
    label,
    icon,
    current,
    children,
}: {
    to: Destination | undefined;
    label: string;
    icon: IconName;
    current: boolean;
    /** What sits under the link. */
    children?: ReactNode;
}) {
    const { t } = useTranslation();
    const content = (
        <>
            <NavigationMenuLinkIcon>
                <Icon name={icon} />
            </NavigationMenuLinkIcon>
            {label}
        </>
    );
    return (
        <NavigationMenuItem className="flex-col">
            {to ? (
                <NavigationMenuLink current={current} render={<Link to={to} />}>
                    {content}
                </NavigationMenuLink>
            ) : (
                <BaseButton
                    onClick={() => toast.error(t("nav.unavailable", { name: label }))}
                    className={cn(navigationLinkClass, "cursor-pointer text-start")}
                >
                    {content}
                </BaseButton>
            )}
            {children}
        </NavigationMenuItem>
    );
}

/** The newest projects, under the Projects link. */
function RecentProjects({ current }: { current: string | undefined }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const { data: projects, isPending } = useQuery(trpc.projects.recent.queryOptions());
    if (isPending) return <RecentProjectsSkeleton />;
    if (!projects?.length) return null;
    return (
        <NavigationMenuList aria-label={t("nav.recentProjects")} className="mt-1 gap-0.5 ps-3.5">
            {projects.map(({ id, name }) => (
                <NavigationMenuItem key={id} className="min-w-0">
                    <NavigationMenuLink
                        current={id === current}
                        className="min-h-7.5 min-w-0 py-1 text-sm"
                        render={<Link to="/projects/$id" params={{ id }} title={name} />}
                    >
                        <NavigationMenuLinkIcon className="size-4">
                            <Icon name="folder" />
                        </NavigationMenuLinkIcon>
                        <span className="truncate">{name}</span>
                    </NavigationMenuLink>
                </NavigationMenuItem>
            ))}
        </NavigationMenuList>
    );
}

function RecentProjectsSkeleton() {
    return (
        <Loading className="mt-1 flex w-full flex-col gap-0.5 ps-3.5">
            {["w-28", "w-24", "w-30"].map((width) => (
                <div key={width} className="flex h-7.5 items-center gap-2 px-2">
                    <Skeleton className="size-4" />
                    <Skeleton className={cn("h-3.5", width)} />
                </div>
            ))}
        </Loading>
    );
}

/** The navigation on the steel ground, in labelled groups; the account menu sits at the bottom. */
export function Sidebar({ me }: { me: { name: string; email: string } | null }) {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const project = pathname.match(/^\/projects\/([^/]+)/)?.[1];
    const isCurrent = (to: Destination) => pathname === to || pathname.startsWith(`${to}/`);

    return (
        <aside className="flex w-48 shrink-0 flex-col gap-13">
            <Wordmark className="mt-1 w-48 text-ink opacity-85 dark:opacity-80" />
            <NavigationMenu
                aria-label={t("nav.main")}
                orientation="vertical"
                className="flex-1 flex-col gap-6"
            >
                {GROUPS.map(([group, links]) => (
                    <div key={group} className="flex flex-col gap-1.5">
                        <p
                            id={`nav-${group}`}
                            className="px-2 font-display text-[11px] leading-3.5 font-normal tracking-[0.04em] text-muted"
                        >
                            {t(`nav.groups.${group}`)}
                        </p>
                        <NavigationMenuList aria-labelledby={`nav-${group}`}>
                            {links.map(([key, icon, to]) => (
                                <SidebarLink
                                    key={key}
                                    to={to}
                                    label={t(`nav.${key}`)}
                                    icon={icon}
                                    current={to !== undefined && isCurrent(to)}
                                >
                                    {key === "projects" &&
                                        (me ? (
                                            <RecentProjects current={project} />
                                        ) : (
                                            <RecentProjectsSkeleton />
                                        ))}
                                </SidebarLink>
                            ))}
                        </NavigationMenuList>
                    </div>
                ))}
            </NavigationMenu>
            {me ? <UserMenu me={me} /> : <UserMenuSkeleton />}
        </aside>
    );
}
