import type { ComponentProps } from "react";
import {
    Popover as BasePopover,
    PopoverContent as BasePopoverContent,
    PopoverTrigger,
} from "@ui-sdk/react/popover";
import { cn } from "../libs/cn";
import { POPUP_GAP, sheetClass } from "../libs/popup";

export { PopoverTrigger };

export function Popover(props: ComponentProps<typeof BasePopover>) {
    return <BasePopover presentation="auto" {...props} />;
}

/** It keeps the browser's popover box, so it sets its own border, padding and background. */
export function PopoverContent({
    className,
    sideOffset = POPUP_GAP,
    ...props
}: Omit<ComponentProps<typeof BasePopoverContent>, "className"> & { className?: string }) {
    return (
        <BasePopoverContent
            sideOffset={sideOffset}
            className={cn(
                "rounded-card border border-edge bg-surface shadow-float p-3 font-display text-ink outline-none",
                "origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-settle",
                "data-starting-style:scale-96 data-starting-style:opacity-0 data-ending-style:scale-96 data-ending-style:opacity-0 motion-reduce:transition-none",
                sheetClass,
                className,
            )}
            {...props}
        />
    );
}
