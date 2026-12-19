import type { ComponentProps } from "react";
import {
    NavigationMenu as BaseNavigationMenu,
    NavigationMenuItem as BaseNavigationMenuItem,
    NavigationMenuLink as BaseNavigationMenuLink,
    NavigationMenuLinkIcon as BaseNavigationMenuLinkIcon,
    NavigationMenuList as BaseNavigationMenuList,
} from "@ui-sdk/react/navigation-menu";
import { cn } from "../libs/cn";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export function NavigationMenu({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseNavigationMenu>>) {
    return <BaseNavigationMenu className={cn("flex", className)} {...props} />;
}

export function NavigationMenuList({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseNavigationMenuList>>) {
    return (
        <BaseNavigationMenuList
            className={cn("flex w-full flex-col gap-1.25 data-[orientation=horizontal]:flex-row", className)}
            {...props}
        />
    );
}

export function NavigationMenuItem({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseNavigationMenuItem>>) {
    return <BaseNavigationMenuItem className={cn("flex", className)} {...props} />;
}

/** For an entry that isn't a link, too. */
export const navigationLinkClass = cn(
    "flex min-h-8.75 w-full pointer-coarse:min-h-11 items-center gap-2 rounded-button px-2 py-1.5",
    "font-display text-nav font-medium text-ink-soft transition-colors",
    "outline-none hover:bg-ink/5 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring",
    "data-current:bg-ink/9 data-current:font-semibold data-current:text-ink",
);

/** A sidebar entry. Pass `current` for the page on screen; give it a router link through `render`. */
export function NavigationMenuLink({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseNavigationMenuLink>>) {
    return <BaseNavigationMenuLink className={cn(navigationLinkClass, className)} {...props} />;
}

export function NavigationMenuLinkIcon({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseNavigationMenuLinkIcon>>) {
    return (
        <BaseNavigationMenuLinkIcon
            className={cn("inline-flex size-4.75 shrink-0 items-center justify-center", className)}
            {...props}
        />
    );
}
