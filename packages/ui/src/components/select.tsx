import type { ComponentProps, ReactNode } from "react";
import {
    Select as BaseSelect,
    SelectContent as BaseSelectContent,
    SelectItem as BaseSelectItem,
    SelectItemIcon as BaseSelectItemIcon,
    SelectItemIndicator,
    SelectTrigger as BaseSelectTrigger,
    SelectValue,
    SelectValueIcon,
    type SelectProps,
} from "@ui-sdk/react/select";
import { cn } from "../libs/cn";
import { POPUP_GAP, sheetClass } from "../libs/popup";
import { buttonClass } from "./button";
import { Icon } from "./icon";
import { controlClass } from "./input";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export { SelectValue };

export function Select<T = string, Multiple extends boolean | undefined = false>(
    props: SelectProps<T, Multiple>,
) {
    return <BaseSelect<T, Multiple> presentation="auto" {...props} />;
}

export function SelectTrigger({
    className,
    children,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseSelectTrigger>>, "children"> & { children: ReactNode }) {
    return (
        <BaseSelectTrigger
            className={cn(
                controlClass,
                "group/select flex h-12 cursor-default items-center justify-between gap-2 pe-3 text-start",
                "data-placeholder:text-ink-soft/55 data-disabled:cursor-not-allowed",
                "not-data-disabled:hover:border-edge not-data-disabled:hover:bg-hover data-open:border-edge data-open:bg-hover",
                className,
            )}
            {...props}
        >
            {children}
            <Icon
                name="chevron-down"
                className="text-muted transition-[rotate,color] duration-150 group-hover/select:text-ink group-data-open/select:rotate-180 group-data-open/select:text-ink motion-reduce:transition-none"
            />
        </BaseSelectTrigger>
    );
}

/**
 * A square trigger that shows only the selected item's `SelectItemIcon`, for compact pickers.
 * Needs an `aria-label`: the icon is not a name.
 */
export function SelectIconTrigger({
    className,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseSelectTrigger>>, "children">) {
    return (
        <BaseSelectTrigger
            className={buttonClass(
                "outline",
                "md",
                cn(
                    "size-9.5 bg-surface px-0 text-sm font-medium tracking-normal hover:bg-hover data-open:bg-hover",
                    className,
                ),
            )}
            {...props}
        >
            <SelectValueIcon className="flex size-5 items-center justify-center" />
        </BaseSelectTrigger>
    );
}

/** Select content keeps the browser's popover box, so it sets border, padding and background itself. */
export function SelectContent({
    className,
    sideOffset = POPUP_GAP,
    ...props
}: WithClass<ComponentProps<typeof BaseSelectContent>>) {
    return (
        <BaseSelectContent
            sideOffset={sideOffset}
            className={cn(
                "max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto rounded-card border border-edge bg-surface shadow-float p-1.5 font-display text-ink",
                "origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-settle",
                "data-starting-style:scale-96 data-starting-style:opacity-0 data-ending-style:scale-96 data-ending-style:opacity-0",
                "motion-reduce:transition-none",
                sheetClass,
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
                "flex cursor-default items-center gap-2 min-h-9 in-sheet:min-h-12 in-sheet:text-[15px] rounded-button px-2.5 text-sm font-medium text-ink-soft",
                "outline-none data-highlighted:bg-hover data-highlighted:text-ink data-selected:text-ink data-disabled:opacity-50",
                className,
            )}
            {...props}
        >
            {children}
            <SelectItemIndicator aria-hidden="true" className="ms-auto flex">
                <Icon name="check" />
            </SelectItemIndicator>
        </BaseSelectItem>
    );
}

/** The item's icon, kept out of its name; a `SelectIconTrigger` shows the selected one. */
export function SelectItemIcon({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseSelectItemIcon>>) {
    return (
        <BaseSelectItemIcon
            className={cn("inline-flex size-5 shrink-0 items-center justify-center", className)}
            {...props}
        />
    );
}
