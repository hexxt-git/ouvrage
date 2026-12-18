import type { ComponentProps, ReactNode } from "react";
import {
    Tabs,
    TabsList as BaseTabsList,
    TabsPanel as BaseTabsPanel,
    TabsTab as BaseTabsTab,
} from "@ui-sdk/react/tabs";
import { cn } from "../libs/cn";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export { Tabs };

/** A strip along the top of a panel, like a browser's. `end` sits at its far side; the strip is its size container. */
export function TabsList({
    end,
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseTabsList>> & { end?: ReactNode }) {
    return (
        <div
            className={cn(
                "@container flex h-13.5 shrink-0 items-center justify-between gap-4 bg-band px-5.5",
                className,
            )}
        >
            <BaseTabsList className="flex min-w-0 self-end" {...props} />
            {end}
        </div>
    );
}

/** The selected tab is the panel's own colour and flares into it through two inverted corners. */
export function TabsTab({ className, ...props }: WithClass<ComponentProps<typeof BaseTabsTab>>) {
    return (
        <BaseTabsTab
            className={cn(
                "relative h-12 cursor-pointer rounded-t-card px-5 pb-1.5 font-display text-base font-semibold whitespace-nowrap text-muted transition-colors outline-none",
                "not-data-selected:hover:text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                "data-selected:bg-surface data-selected:text-ink",
                "before:absolute before:-left-2.5 before:bottom-0 before:size-2.5 before:bg-surface before:mask-[radial-gradient(circle_at_0_0,transparent_0.6rem,black_0.65rem)] not-data-selected:before:hidden",
                "after:absolute after:-right-2.5 after:bottom-0 after:size-2.5 after:bg-surface after:mask-[radial-gradient(circle_at_100%_0,transparent_0.6rem,black_0.65rem)] not-data-selected:after:hidden",
                className,
            )}
            {...props}
        />
    );
}

/** Its first child loses any line along its top: the selected tab opens straight into it. */
export function TabsPanel({ className, ...props }: WithClass<ComponentProps<typeof BaseTabsPanel>>) {
    return (
        <BaseTabsPanel
            className={cn(
                "outline-none *:first:border-t-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                className,
            )}
            {...props}
        />
    );
}
