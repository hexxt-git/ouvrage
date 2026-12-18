import type { ComponentProps, ReactNode } from "react";
import {
    Select,
    SelectContent as BaseSelectContent,
    SelectItem as BaseSelectItem,
    SelectItemIndicator,
    SelectTrigger as BaseSelectTrigger,
    SelectValue,
} from "@ui-sdk/react/select";
import { cn } from "../libs/cn";
import { controlClass } from "./input";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export { Select, SelectValue };

export function SelectTrigger({ className, ...props }: WithClass<ComponentProps<typeof BaseSelectTrigger>>) {
    return (
        <BaseSelectTrigger
            className={cn(
                controlClass,
                "flex h-9 items-center justify-between gap-2 text-start data-placeholder:text-muted",
                "after:text-muted after:content-['▾']",
                className,
            )}
            {...props}
        />
    );
}

/** Select content keeps the browser's popover box, so it sets border, padding and background itself. */
export function SelectContent({ className, ...props }: WithClass<ComponentProps<typeof BaseSelectContent>>) {
    return (
        <BaseSelectContent
            className={cn(
                "min-w-(--anchor-width) rounded-card border border-line bg-surface p-1 text-ink shadow-lg",
                "origin-(--transform-origin) transition-[opacity,scale] duration-150",
                "data-starting-style:scale-96 data-starting-style:opacity-0 data-ending-style:scale-96 data-ending-style:opacity-0",
                "motion-reduce:transition-none",
                className,
            )}
            {...props}
        />
    );
}

export function SelectItem({
    className,
    children,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseSelectItem>>, "children"> & { children: ReactNode }) {
    return (
        <BaseSelectItem
            className={cn(
                "flex cursor-default items-center justify-between gap-4 rounded-control px-2 py-1.5 text-sm",
                "outline-none data-highlighted:bg-line/60 data-disabled:opacity-50",
                className,
            )}
            {...props}
        >
            {children}
            <SelectItemIndicator aria-hidden="true">✓</SelectItemIndicator>
        </BaseSelectItem>
    );
}
