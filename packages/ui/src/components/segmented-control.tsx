import type { ComponentProps, ReactNode } from "react";
import {
    SegmentedControl as BaseSegmentedControl,
    SegmentedControlIndicator,
    SegmentedControlItem as BaseSegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { cn } from "../libs/cn";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export function SegmentedControl({
    className,
    children,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseSegmentedControl>>, "children"> & { children: ReactNode }) {
    return (
        <BaseSegmentedControl
            className={cn(
                "relative inline-flex rounded-control border border-line bg-ground p-0.5",
                className,
            )}
            {...props}
        >
            <SegmentedControlIndicator className="absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-[calc(var(--radius-control)-2px)] bg-surface shadow-sm transition-all duration-150 motion-reduce:transition-none" />
            {children}
        </BaseSegmentedControl>
    );
}

export function SegmentedControlItem({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseSegmentedControlItem>>) {
    return (
        <BaseSegmentedControlItem
            className={cn(
                "relative z-10 h-7 rounded-[calc(var(--radius-control)-2px)] px-2.5 text-xs font-medium text-muted",
                "outline-none focus-visible:ring-2 focus-visible:ring-ring data-checked:text-ink",
                className,
            )}
            {...props}
        />
    );
}
