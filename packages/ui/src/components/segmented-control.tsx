import type { ComponentProps, ReactNode } from "react";
import {
    SegmentedControl as BaseSegmentedControl,
    SegmentedControlIndicator,
    SegmentedControlItem as BaseSegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { cn } from "../libs/cn";

type WithClass<T> = Omit<T, "className"> & { className?: string };

/** What stands behind the checked item and slides to the next one. */
export const slidingClass = cn(
    "absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left)",
    "h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) not-data-visible:hidden",
    "transition-[left,top,width,height] duration-300 ease-settle data-[activation-direction=none]:transition-none motion-reduce:transition-none",
);

export function SegmentedControl({
    className,
    children,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseSegmentedControl>>, "children"> & { children: ReactNode }) {
    return (
        <BaseSegmentedControl
            className={cn("relative inline-flex gap-0.5 rounded-button bg-hover p-0.5", className)}
            {...props}
        >
            <SegmentedControlIndicator
                className={cn(
                    slidingClass,
                    "rounded-[calc(var(--radius-button)-2px)] bg-surface shadow-[0_1px_0_0] shadow-brand",
                )}
            />
            {children}
        </BaseSegmentedControl>
    );
}

/** Square by default: give it an icon or a short code, with the full name for screen readers. */
export function SegmentedControlItem({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseSegmentedControlItem>>) {
    return (
        <BaseSegmentedControlItem
            className={cn(
                "relative z-10 inline-flex size-8 items-center justify-center rounded-[calc(var(--radius-button)-2px)]",
                "font-display text-help font-semibold text-muted transition-colors hover:text-ink-soft",
                "outline-none focus-visible:ring-2 focus-visible:ring-ring data-checked:text-ink",
                className,
            )}
            {...props}
        />
    );
}
