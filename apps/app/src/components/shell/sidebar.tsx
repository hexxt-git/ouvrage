import { useEffect, useId, type ReactNode } from "react";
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
import { useSidebar } from "./sidebar-state";
import { foldingLabel, UserMenu, UserMenuSkeleton } from "./user-menu";

type Destination = "/overview" | "/documents" | "/projects" | "/knowledge" | "/audit" | "/team" | "/logs";
type Entry =
    "overview" | "documents" | "projects" | "templates" | "knowledgeBase" | "audit" | "team" | "logs";

/** An entry without an address isn't built yet: pressing it says so. */
const GROUPS: readonly (readonly [
    "workspace" | "team",
    readonly (readonly [Entry, IconName, Destination?])[],
])[] = [
    [
        "workspace",
        [
            ["overview", "element-4", "/overview"],
            ["documents", "document-text", "/documents"],
            ["projects", "document-search", "/projects"],
            ["templates", "duplicate"],
            ["knowledgeBase", "book", "/knowledge"],
            ["audit", "document-inspect", "/audit"],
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
    open,
    children,
}: {
    to: Destination | undefined;
    label: string;
    icon: IconName;
    current: boolean;
    open: boolean;
    /** What sits under the link. */
    children?: ReactNode;
}) {
    const { t } = useTranslation();
    const content = (
        <>
            <NavigationMenuLinkIcon>
                <Icon name={icon} />
            </NavigationMenuLinkIcon>
            <span className={foldingLabel}>{label}</span>
        </>
    );
    const title = open ? undefined : label;
    return (
        <NavigationMenuItem className="flex-col">
            {to ? (
                <NavigationMenuLink current={current} title={title} render={<Link to={to} />}>
                    {content}
                </NavigationMenuLink>
            ) : (
                <BaseButton
                    title={title}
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
                        className="min-h-7.5 min-w-0 py-1 text-sm pointer-coarse:min-h-10"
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
                <div key={width} className="flex h-7.5 items-center px-2">
                    <Skeleton className={cn("h-5", width)} />
                </div>
            ))}
        </Loading>
    );
}

/** Pages that need the width: the sidebar folds on the way in, and opens again on the way out. */
const WIDE_PAGE = /^\/projects\/[^/]+\/(documents\/|new$)/;

/** The navigation on the steel ground, in labelled groups; the account menu sits at the bottom. The logo folds it. */
export function Sidebar({ me }: { me: { name: string; email: string } | null }) {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const { open, toggle, autoFold, restore } = useSidebar();
    const wide = WIDE_PAGE.test(pathname);
    useEffect(() => {
        if (wide) autoFold();
        else restore();
    }, [wide, autoFold, restore]);
    const toggleLabel = t(open ? "nav.fold" : "nav.unfold");

    return (
        <aside
            data-open={open}
            className={cn(
                "group/sidebar flex shrink-0 flex-col gap-13 overflow-clip max-lg:hidden transition-[width] duration-300 ease-in-out [overflow-clip-margin:3px] motion-reduce:transition-none",
                open ? "w-48" : "w-9",
            )}
        >
            <BaseButton
                aria-label={toggleLabel}
                aria-expanded={open}
                title={toggleLabel}
                onClick={toggle}
                className={cn(
                    "mt-1 cursor-pointer overflow-hidden rounded-sm text-ink opacity-85 outline-none transition-[width,translate,opacity] duration-300 ease-in-out hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none dark:opacity-80",
                    open ? "w-48" : "w-6.5 translate-x-1.25",
                )}
            >
                <Wordmark className="w-48 text-ink" />
            </BaseButton>
            <Navigation me={me} open={open} />
        </aside>
    );
}

/** Every page of the workspace, then the account. */
export function Navigation({
    me,
    open,
}: {
    me: { name: string; email: string } | null;
    /** Not folded to its icons. */
    open: boolean;
}) {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const id = useId();
    const project = pathname.match(/^\/projects\/([^/]+)/)?.[1];
    const isCurrent = (to: Destination) => pathname === to || pathname.startsWith(`${to}/`);
    return (
        <>
            <NavigationMenu
                aria-label={t("nav.main")}
                orientation="vertical"
                className="flex-1 flex-col gap-6"
            >
                {GROUPS.map(([group, links]) => (
                    <div key={group} className="flex flex-col gap-1.5">
                        <p
                            id={`${id}-${group}`}
                            className={cn(
                                "h-3.5 px-2 font-display text-[11px] leading-3.5 font-normal tracking-[0.04em] text-muted",
                                foldingLabel,
                            )}
                        >
                            {t(`nav.groups.${group}`)}
                        </p>
                        <NavigationMenuList aria-labelledby={`${id}-${group}`}>
                            {links.map(([key, icon, to]) => (
                                <SidebarLink
                                    key={key}
                                    to={to}
                                    label={t(`nav.${key}`)}
                                    icon={icon}
                                    open={open}
                                    current={to !== undefined && isCurrent(to)}
                                >
                                    {key === "projects" && (
                                        <div
                                            inert={!open}
                                            className={cn(
                                                "grid w-full transition-[grid-template-rows,opacity] duration-300 ease-in-out motion-reduce:transition-none",
                                                open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0",
                                            )}
                                        >
                                            <div className="min-h-0 min-w-0 overflow-clip [overflow-clip-margin:3px]">
                                                {me ? (
                                                    <RecentProjects current={project} />
                                                ) : (
                                                    <RecentProjectsSkeleton />
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </SidebarLink>
                            ))}
                        </NavigationMenuList>
                    </div>
                ))}
            </NavigationMenu>
            {me ? <UserMenu me={me} /> : <UserMenuSkeleton />}
        </>
    );
}
