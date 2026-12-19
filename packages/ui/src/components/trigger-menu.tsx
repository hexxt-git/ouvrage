import type { ComponentProps } from "react";
import {
    TriggerMenu,
    TriggerMenuContent as BaseTriggerMenuContent,
    TriggerMenuEmpty as BaseTriggerMenuEmpty,
    TriggerMenuItem as BaseTriggerMenuItem,
    TriggerMenuList as BaseTriggerMenuList,
} from "@ui-sdk/react/trigger-menu";
import { cn } from "../libs/cn";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export { TriggerMenu };
export type { TextEditorAdapter, TriggerMenuDataItem } from "@ui-sdk/react/trigger-menu";

/** The list that opens at the caret. It keeps the browser's popover box, so it sets its own border and background. */
export function TriggerMenuContent({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseTriggerMenuContent>>) {
    return (
        <BaseTriggerMenuContent
            className={cn(
                "w-64 rounded-card border border-edge bg-surface shadow-float p-1.5 font-display text-ink outline-none",
                "origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-settle",
                "data-starting-style:scale-96 data-starting-style:opacity-0 data-ending-style:scale-96 data-ending-style:opacity-0 motion-reduce:transition-none",
                className,
            )}
            {...props}
        />
    );
}

export function TriggerMenuList({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseTriggerMenuList>>) {
    return (
        <BaseTriggerMenuList
            className={cn(
                "relative max-h-[min(19rem,var(--available-height,19rem))] overflow-y-auto",
                className,
            )}
            {...props}
        />
    );
}

export function TriggerMenuItem({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseTriggerMenuItem>>) {
    return (
        <BaseTriggerMenuItem
            className={cn(
                "flex h-9.5 cursor-pointer items-center gap-3 rounded-button px-2.5 text-[15px] font-medium text-ink-soft",
                "data-highlighted:bg-hover data-highlighted:text-ink",
                className,
            )}
            {...props}
        />
    );
}

export function TriggerMenuEmpty({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseTriggerMenuEmpty>>) {
    return (
        <BaseTriggerMenuEmpty
            className={cn("px-2.5 py-2 text-sm font-medium text-muted empty:p-0", className)}
            {...props}
        />
    );
}
