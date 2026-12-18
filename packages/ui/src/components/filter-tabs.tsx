import type { ComponentProps, ReactNode } from "react";
import {
    SegmentedControl as BaseSegmentedControl,
    SegmentedControlItem as BaseSegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { cn } from "../libs/cn";
import { Skeleton } from "./skeleton";

type WithClass<T> = Omit<T, "className"> & { className?: string };

/** Separate buttons that pick which part of a list is shown; the picked one is dark. Needs an `aria-label`. */
export function FilterTabs({ className, ...props }: WithClass<ComponentProps<typeof BaseSegmentedControl>>) {
    return <BaseSegmentedControl className={cn("flex flex-wrap gap-2.5", className)} {...props} />;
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
                "group/tab inline-flex h-11 cursor-pointer items-center gap-2.5 rounded-button border border-edge bg-surface px-5",
                "font-display text-[15px] font-semibold whitespace-nowrap text-ink-soft transition-colors hover:bg-hover",
                "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                "data-checked:border-ink data-checked:bg-ink data-checked:text-surface",
                className,
            )}
            {...props}
        >
            {children}
            {count === null && <Skeleton className="h-3 w-2.5 bg-current/20" />}
            {typeof count === "number" && (
                <span className="text-[13px] text-muted tabular-nums group-data-checked/tab:text-surface/65">
                    {count}
                </span>
            )}
        </BaseSegmentedControlItem>
    );
}
