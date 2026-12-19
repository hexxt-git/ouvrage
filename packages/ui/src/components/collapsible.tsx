import type { ComponentProps, ReactNode } from "react";
import {
    Collapsible,
    CollapsiblePanel as BasePanel,
    CollapsibleTrigger as BaseTrigger,
} from "@ui-sdk/react/collapsible";
import { cn } from "../libs/cn";
import { Icon } from "./icon";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export { Collapsible };

/** One quiet line; its arrow turns as the panel opens. */
export function CollapsibleTrigger({
    className,
    children,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseTrigger>>, "children"> & {
    children: ReactNode;
}) {
    return (
        <BaseTrigger
            className={cn(
                "group/collapsible flex min-h-8 max-w-full cursor-pointer items-center gap-2 rounded-button px-2 text-start font-display text-sm font-medium text-ink-soft",
                "outline-none transition-colors hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ring",
                className,
            )}
            {...props}
        >
            {children}
            <Icon
                name="chevron-down"
                className="size-3.5 shrink-0 text-muted transition-[rotate] duration-150 group-data-open/collapsible:rotate-180 motion-reduce:transition-none"
            />
        </BaseTrigger>
    );
}

export function CollapsiblePanel({ className, ...props }: WithClass<ComponentProps<typeof BasePanel>>) {
    return (
        <BasePanel
            className={cn(
                "h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-150 ease-settle",
                "data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none",
                className,
            )}
            {...props}
        />
    );
}
