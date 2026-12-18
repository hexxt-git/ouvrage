import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { useTranslation } from "react-i18next";
import { LOCALES } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { Icon, type IconName } from "@ouvrage/ui/icon";
import {
    Menu,
    MenuContent,
    MenuGroupLabel,
    MenuItem,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
} from "@ouvrage/ui/menu";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Avatar } from "@ouvrage/ui/table";
import { localeOf } from "@/i18n";
import { authClient, unwrap } from "@/libs/auth-client";
import { useSettleWorkspace } from "@/libs/live";
import { useTRPC } from "@/trpc";

const THEMES = [
    ["light", "sun"],
    ["dark", "moon"],
    ["system", "monitor"],
] as const satisfies readonly (readonly [string, IconName])[];

/** What fades out as the sidebar folds around it. */
export const foldingLabel =
    "whitespace-nowrap transition-opacity duration-200 group-data-[open=false]/sidebar:opacity-0 motion-reduce:transition-none";

/** The account at the bottom of the sidebar: workspaces, preferences and log out. */
export function UserMenu({ me }: { me: { name: string; email: string } }) {
    const { t, i18n } = useTranslation();
    const { theme, setTheme } = useTheme();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const settleWorkspace = useSettleWorkspace();
    const mine = useQuery(trpc.organizations.mine.queryOptions());
    const active = mine.data?.activeOrganizationId ?? null;
    const workspace = mine.data?.memberships.find((m) => m.organizationId === active);

    async function switchTo(organizationId: string) {
        if (organizationId === active) return;
        await unwrap(authClient.organization.setActive({ organizationId }));
        await settleWorkspace();
    }

    async function signOut() {
        await authClient.signOut();
        queryClient.clear();
        await navigate({ to: "/sign-in" });
    }

    return (
        <Menu>
            <MenuTrigger
                aria-label={t("account.menu", { email: me.email })}
                className="flex w-full items-center gap-2.5 overflow-clip rounded-control py-1.5 ps-1.5 text-start outline-none transition-[background-color,padding] duration-300 group-data-[open=false]/sidebar:ps-0.5 hover:bg-surface/50 focus-visible:ring-2 focus-visible:ring-ring data-open:bg-surface/60"
            >
                <Avatar name={me.name || me.email} email={me.email} className="size-8 text-[11px]" />
                <span className={cn("flex min-w-0 flex-1 flex-col", foldingLabel)}>
                    <span className="truncate font-display text-sm font-semibold text-ink">
                        {me.name || me.email}
                    </span>
                    {mine.isPending && <Skeleton className="mt-1 h-3 w-20" />}
                    {workspace && (
                        <span className="truncate font-display text-help font-medium text-ink-soft">
                            {workspace.name}
                        </span>
                    )}
                </span>
                <Icon name="chevron-up-down" className={cn("me-1.5 text-ink-soft", foldingLabel)} />
            </MenuTrigger>
            <MenuContent side="top" align="start" sideOffset={8} className="w-72">
                <div className="flex items-center gap-3 px-2.5 pt-2 pb-2.5">
                    <Avatar name={me.name || me.email} email={me.email} />
                    <span className="flex min-w-0 flex-col">
                        <span className="truncate font-display text-[15px] font-semibold text-ink">
                            {me.name}
                        </span>
                        <span className="truncate font-display text-sm font-medium text-muted">
                            {me.email}
                        </span>
                    </span>
                </div>
                <MenuSeparator />
                <MenuRadioGroup
                    name="workspace"
                    value={active}
                    onValueChange={(value) => void switchTo(value)}
                >
                    <MenuGroupLabel>{t("account.workspaces")}</MenuGroupLabel>
                    {(mine.data?.memberships ?? []).map((m) => (
                        <MenuRadioItem key={m.organizationId} value={m.organizationId} closeOnSelect>
                            <Icon name="building" />
                            <span className="truncate">{m.name}</span>
                        </MenuRadioItem>
                    ))}
                </MenuRadioGroup>
                <MenuItem value="new-workspace" onSelect={() => void navigate({ to: "/onboarding" })}>
                    <Icon name="add" />
                    {t("account.newWorkspace")}
                </MenuItem>
                <MenuSeparator />
                <MenuSub>
                    <MenuSubTrigger>
                        <Icon name={THEMES.find(([value]) => value === theme)?.[1] ?? "sun"} />
                        {t("nav.theme")}
                    </MenuSubTrigger>
                    <MenuSubContent>
                        <MenuRadioGroup name="theme" value={theme ?? "light"} onValueChange={setTheme}>
                            {THEMES.map(([value, icon]) => (
                                <MenuRadioItem key={value} value={value}>
                                    <Icon name={icon} />
                                    {t(`theme.${value}`)}
                                </MenuRadioItem>
                            ))}
                        </MenuRadioGroup>
                    </MenuSubContent>
                </MenuSub>
                <MenuSub>
                    <MenuSubTrigger>
                        <span aria-hidden="true" className="w-[19px] text-center text-[13px] font-medium">
                            {localeOf(i18n.resolvedLanguage).toUpperCase()}
                        </span>
                        {t("nav.language")}
                    </MenuSubTrigger>
                    <MenuSubContent>
                        <MenuRadioGroup
                            name="language"
                            value={localeOf(i18n.resolvedLanguage)}
                            onValueChange={(value) => void i18n.changeLanguage(value)}
                        >
                            {LOCALES.map((locale) => (
                                <MenuRadioItem key={locale} value={locale} lang={locale}>
                                    {t(`language.${locale}`)}
                                </MenuRadioItem>
                            ))}
                        </MenuRadioGroup>
                    </MenuSubContent>
                </MenuSub>
                <MenuSeparator />
                <MenuItem value="sign-out" onSelect={() => void signOut()}>
                    <Icon name="logout" />
                    {t("account.signOut")}
                </MenuItem>
            </MenuContent>
        </Menu>
    );
}

export function UserMenuSkeleton() {
    return (
        <div className="flex h-12 items-center gap-2.5 p-1.5">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3 w-20" />
            </div>
        </div>
    );
}
