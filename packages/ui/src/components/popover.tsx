import type { ComponentProps } from "react";
import { Popover, PopoverContent as BasePopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import { cn } from "../libs/cn";

export { Popover, PopoverTrigger };

/** It keeps the browser's popover box, so it sets its own border, padding and background. */
export function PopoverContent({
    className,
    ...props
}: Omit<ComponentProps<typeof BasePopoverContent>, "className"> & { className?: string }) {
    return (
        <BasePopoverContent
            className={cn(
                "rounded-card border border-edge bg-surface p-3 font-display text-ink outline-none",
                className,
            )}
            {...props}
        />
    );
}
