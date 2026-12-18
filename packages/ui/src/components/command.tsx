import type { ComponentProps } from "react";
import {
    Command,
    CommandEmpty as BaseCommandEmpty,
    CommandGroup,
    CommandGroupLabel as BaseCommandGroupLabel,
    CommandInput as BaseCommandInput,
    CommandItem as BaseCommandItem,
    CommandList as BaseCommandList,
} from "@ui-sdk/react/command";
import { cn } from "../libs/cn";
import { Icon } from "./icon";

type WithClass<T> = Omit<T, "className"> & { className?: string };

/** A search over a list that stays open: arrow keys move through it while the cursor stays in the field. */
export { Command, CommandGroup };

/** Fills the top of what holds the list. Needs an `aria-label`. */
export function CommandInput({ className, ...props }: WithClass<ComponentProps<typeof BaseCommandInput>>) {
    return (
        <div className="relative shrink-0 border-b border-table-line">
            <Icon
                name="search"
                className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted"
            />
            <BaseCommandInput
                className={cn(
                    "h-12 w-full bg-transparent ps-11 pe-4 font-display text-[15px] font-medium text-ink outline-none placeholder:text-ink-soft/55",
                    className,
                )}
                {...props}
            />
        </div>
    );
}

export function CommandList({ className, ...props }: WithClass<ComponentProps<typeof BaseCommandList>>) {
    return (
        <BaseCommandList
            className={cn("relative min-h-0 overflow-y-auto overscroll-contain p-1.5", className)}
            {...props}
        />
    );
}

export function CommandGroupLabel({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseCommandGroupLabel>>) {
    return (
        <BaseCommandGroupLabel
            className={cn("px-2.5 pt-2.5 pb-1 text-help font-semibold text-muted", className)}
            {...props}
        />
    );
}

export function CommandItem({ className, ...props }: WithClass<ComponentProps<typeof BaseCommandItem>>) {
    return (
        <BaseCommandItem
            className={cn(
                "flex min-h-11 cursor-pointer scroll-my-1.5 items-center gap-3 rounded-button px-2.5 py-1.5 outline-none data-highlighted:bg-hover",
                className,
            )}
            {...props}
        />
    );
}

export function CommandEmpty({ className, ...props }: WithClass<ComponentProps<typeof BaseCommandEmpty>>) {
    return (
        <BaseCommandEmpty
            className={cn("px-4 py-5 text-sm font-medium text-pretty text-muted empty:p-0", className)}
            {...props}
        />
    );
}
