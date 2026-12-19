import type { ComponentProps } from "react";
import { Toggle } from "@ui-sdk/react/toggle";
import {
    Toolbar as BaseToolbar,
    ToolbarButton as BaseToolbarButton,
    ToolbarSeparator as BaseToolbarSeparator,
} from "@ui-sdk/react/toolbar";
import { cn } from "../libs/cn";

type WithClass<T> = Omit<T, "className"> & { className?: string };

/** A floating strip of controls, flat like the other popups. */
export function Toolbar({ className, ...props }: WithClass<ComponentProps<typeof BaseToolbar>>) {
    return (
        <BaseToolbar
            className={cn(
                "flex w-max items-center gap-0.5 rounded-card border border-edge bg-surface shadow-float p-1 font-display text-ink-soft",
                className,
            )}
            {...props}
        />
    );
}

const itemClass = cn(
    "inline-flex h-8.5 cursor-pointer items-center justify-center gap-2 rounded-button px-2 text-sm font-semibold whitespace-nowrap transition-colors",
    "outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ring data-open:bg-hover data-disabled:opacity-40",
);

export function ToolbarButton({ className, ...props }: WithClass<ComponentProps<typeof BaseToolbarButton>>) {
    return <BaseToolbarButton className={cn(itemClass, className)} {...props} />;
}

export function ToolbarToggle({ className, ...props }: WithClass<ComponentProps<typeof Toggle>>) {
    return (
        <Toggle
            className={cn(itemClass, "data-pressed:bg-brand data-pressed:text-ink", className)}
            {...props}
        />
    );
}

export function ToolbarSeparator({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseToolbarSeparator>>) {
    return <BaseToolbarSeparator className={cn("mx-1 h-5 w-px bg-edge", className)} {...props} />;
}
