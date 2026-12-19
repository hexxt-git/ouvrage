import type { ComponentProps } from "react";
import {
    Resizable as BaseResizable,
    ResizableHandle as BaseHandle,
    ResizablePanel as BasePanel,
} from "@ui-sdk/react/resizable";
import { cn } from "../libs/cn";

type WithClass<T> = Omit<T, "className"> & { className?: string };

/** Panels side by side. With `autoSaveId` this device remembers their widths, which needs an `id` on each. */
export function Resizable({ className, ...props }: WithClass<ComponentProps<typeof BaseResizable>>) {
    return <BaseResizable className={cn("flex min-h-0 min-w-0", className)} {...props} />;
}

export function ResizablePanel({ className, ...props }: WithClass<ComponentProps<typeof BasePanel>>) {
    return <BasePanel className={cn("min-h-0 min-w-0 overflow-hidden", className)} {...props} />;
}

/** The line between two panels, blue while it is dragged. Needs an `aria-label`. */
export function ResizableHandle({ className, ...props }: WithClass<ComponentProps<typeof BaseHandle>>) {
    return (
        <BaseHandle
            className={cn(
                // Over the panels, or the one after it covers half of the blue line.
                "relative z-10 w-px shrink-0 bg-table-line outline-none transition-colors",
                "data-dragging:bg-link data-hovering:bg-link focus-visible:bg-link",
                "data-dragging:shadow-[0_0_0_1px] data-hovering:shadow-[0_0_0_1px] focus-visible:shadow-[0_0_0_1px] shadow-link",
                className,
            )}
            {...props}
        />
    );
}
