import type { ComponentProps, ReactNode } from "react";
import {
    Tabs,
    TabsIndicator,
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
    children,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseTabsList>>, "children"> & {
    end?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                "@container flex h-13.5 shrink-0 items-center justify-between gap-4 bg-strip ps-1.5 pe-5.5 max-md:pe-2",
                className,
            )}
        >
            <BaseTabsList
                className="group/tabs relative flex min-w-0 items-end self-stretch max-md:-ms-1.5 max-md:overflow-x-auto max-md:ps-1.5 max-md:pe-2.5 max-md:scrollbar-none"
                {...props}
            >
                <TabsIndicator className={indicatorClass} />
                {children}
            </BaseTabsList>
            {end}
        </div>
    );
}

/**
 * The panel's own colour behind the selected tab, sliding to it: `--tab-ground` when it isn't the surface's. It flares
 * into the panel through two inverted corners; the first tab's is as small as the gap beside it.
 */
const indicatorClass = cn(
    "absolute top-(--active-tab-top) left-(--active-tab-left) h-(--active-tab-height) w-(--active-tab-width) rounded-t-card bg-(--tab-ground,var(--color-surface)) not-data-visible:hidden",
    "transition-[left,width] duration-350 ease-settle data-[activation-direction=none]:transition-none motion-reduce:transition-none",
    "before:absolute before:-left-2.5 before:bottom-0 before:size-2.5 before:bg-inherit before:mask-[radial-gradient(circle_at_0_0,transparent_0.6rem,black_0.65rem)]",
    "group-has-[>button:first-of-type[data-selected]]/tabs:before:-left-1.5 group-has-[>button:first-of-type[data-selected]]/tabs:before:size-1.5 group-has-[>button:first-of-type[data-selected]]/tabs:before:mask-[radial-gradient(circle_at_0_0,transparent_0.35rem,black_0.4rem)]",
    "after:absolute after:-right-2.5 after:bottom-0 after:size-2.5 after:bg-inherit after:mask-[radial-gradient(circle_at_100%_0,transparent_0.6rem,black_0.65rem)]",
);

export function TabsTab({ className, ...props }: WithClass<ComponentProps<typeof BaseTabsTab>>) {
    return (
        <BaseTabsTab
            className={cn(
                "relative h-[calc(100%-0.375rem)] cursor-pointer rounded-t-card px-5 pb-1.5 font-display first-of-type:px-4 max-md:px-3 max-md:text-[15px] max-md:first-of-type:px-3 text-base font-semibold whitespace-nowrap text-ink-soft transition-colors outline-none",
                "not-data-selected:hover:text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                "data-selected:text-ink",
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
