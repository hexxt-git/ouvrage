import type { ComponentProps } from "react";
import {
    Slider,
    SliderControl as BaseSliderControl,
    SliderIndicator as BaseSliderIndicator,
    SliderThumb as BaseSliderThumb,
    SliderTrack as BaseSliderTrack,
} from "@ui-sdk/react/slider";
import { cn } from "../libs/cn";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export { Slider };

/** Taller than the track it holds, so a press beside the line still counts. */
export function SliderControl({ className, ...props }: WithClass<ComponentProps<typeof BaseSliderControl>>) {
    return (
        <BaseSliderControl
            className={cn("flex h-10 w-full cursor-pointer touch-pan-y items-center", className)}
            {...props}
        />
    );
}

export function SliderTrack({ className, ...props }: WithClass<ComponentProps<typeof BaseSliderTrack>>) {
    return <BaseSliderTrack className={cn("h-2 w-full rounded-xs bg-hover", className)} {...props} />;
}

export function SliderIndicator({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseSliderIndicator>>) {
    return <BaseSliderIndicator className={cn("h-full rounded-xs bg-brand", className)} {...props} />;
}

export function SliderThumb({ className, ...props }: WithClass<ComponentProps<typeof BaseSliderThumb>>) {
    return (
        <BaseSliderThumb
            className={cn(
                "h-6 w-3 cursor-grab rounded-[4px] bg-ink ring-surface transition-[background-color,box-shadow] data-dragging:cursor-grabbing",
                "ring-2 hover:bg-ink-soft has-focus-visible:ring-4 has-focus-visible:ring-ring/35",
                className,
            )}
            {...props}
        />
    );
}
