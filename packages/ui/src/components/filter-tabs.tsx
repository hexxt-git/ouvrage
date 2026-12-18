import type { ComponentProps, ReactNode } from "react";
import {
    SegmentedControl as BaseSegmentedControl,
    SegmentedControlIndicator,
    SegmentedControlItem as BaseSegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { cn } from "../libs/cn";
import { slidingClass } from "./segmented-control";
import { Skeleton } from "./skeleton";

type WithClass<T> = Omit<T, "className"> & { className?: string };

const reveal = (target: Element) =>
    target.closest("button")?.scrollIntoView?.({ block: "nearest", inline: "nearest" });

/**
 * Separate buttons that pick which part of a list is shown; a dark block slides to the picked one. On one line, which
 * scrolls when they don't all fit: leave the focus ring 4px of padding. Needs an `aria-label`.
 */
export function FilterTabs({
    className,
    children,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseSegmentedControl>>, "children"> & { children: ReactNode }) {
    return (
        <BaseSegmentedControl
            className={cn(
                "relative flex shrink-0 gap-2.5 scroll-px-6 overflow-x-auto scrollbar-none",
                className,
            )}
            onFocus={({ target }) => reveal(target)}
            // Safari doesn't focus a button that is pressed.
            onClick={({ target }) => reveal(target as Element)}
            // A mouse's wheel only turns one way.
            onWheel={({ currentTarget, deltaX, deltaY }) => {
                if (!deltaX) currentTarget.scrollLeft += deltaY;
            }}
            {...props}
        >
            <SegmentedControlIndicator className={cn(slidingClass, "rounded-button bg-ink duration-350")} />
            {children}
        </BaseSegmentedControl>
    );
}

export function FilterTab({
    count,
    className,
    children,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseSegmentedControlItem>>, "children"> & {
    /** How many entries it shows; null while that loads. */
    count?: number | null;
    children: ReactNode;
}) {
    return (
        <BaseSegmentedControlItem
            className={cn(
                "group/tab relative inline-flex h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-button border border-edge px-5",
                "font-display text-[15px] font-semibold whitespace-nowrap text-ink-soft transition-colors duration-200 not-data-checked:hover:bg-hover",
                "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                "data-checked:border-transparent data-checked:text-surface",
                className,
            )}
            {...props}
        >
            {children}
            {count === null && <Skeleton className="h-3 w-2.5 bg-current/20" />}
            {typeof count === "number" && (
                <span className="text-[13px] text-muted tabular-nums transition-colors duration-200 group-data-checked/tab:text-surface/65">
                    {count}
                </span>
            )}
        </BaseSegmentedControlItem>
    );
}
