import type { ComponentProps, ReactNode } from "react";
import {
    Menu,
    MenuContent as BaseMenuContent,
    MenuGroup,
    MenuGroupLabel as BaseMenuGroupLabel,
    MenuItem as BaseMenuItem,
    MenuItemIndicator,
    MenuRadioGroup,
    MenuRadioItem as BaseMenuRadioItem,
    MenuSeparator as BaseMenuSeparator,
    MenuSub,
    MenuSubContent as BaseMenuSubContent,
    MenuSubTrigger as BaseMenuSubTrigger,
    MenuTrigger,
} from "@ui-sdk/react/menu";
import { cn } from "../libs/cn";
import { Icon } from "./icon";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export { Menu, MenuGroup, MenuRadioGroup, MenuSub, MenuTrigger };

const contentClass = cn(
    "min-w-56 rounded-card border border-edge bg-surface p-1.5 font-display text-ink outline-none",
    "origin-(--transform-origin) transition-[opacity,scale] duration-150",
    "data-starting-style:scale-96 data-starting-style:opacity-0 data-ending-style:scale-96 data-ending-style:opacity-0",
    "motion-reduce:transition-none",
);

/** Menu content keeps the browser's popover box, so it sets border, padding and background itself. */
export function MenuContent({ className, ...props }: WithClass<ComponentProps<typeof BaseMenuContent>>) {
    return <BaseMenuContent className={cn(contentClass, className)} {...props} />;
}

export function MenuSubContent({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseMenuSubContent>>) {
    return <BaseMenuSubContent className={cn(contentClass, className)} {...props} />;
}

const itemClass = cn(
    "flex min-h-10 cursor-default items-center gap-3 rounded-button px-2.5 text-[15px] font-medium text-ink-soft outline-none",
    "data-highlighted:bg-hover data-highlighted:text-ink data-disabled:opacity-50 data-pending:cursor-progress",
    "data-destructive:text-danger data-destructive:data-highlighted:text-danger",
);

export function MenuItem({ className, ...props }: WithClass<ComponentProps<typeof BaseMenuItem>>) {
    return <BaseMenuItem className={cn(itemClass, className)} {...props} />;
}

export function MenuSubTrigger({
    className,
    children,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseMenuSubTrigger>>, "children"> & { children: ReactNode }) {
    return (
        <BaseMenuSubTrigger className={cn(itemClass, "data-open:bg-hover", className)} {...props}>
            {children}
            <Icon name="chevron-down" className="ms-auto -rotate-90 text-muted rtl:rotate-90" />
        </BaseMenuSubTrigger>
    );
}

export function MenuRadioItem({
    className,
    children,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseMenuRadioItem>>, "children"> & { children: ReactNode }) {
    return (
        <BaseMenuRadioItem className={cn(itemClass, "data-checked:text-ink", className)} {...props}>
            {children}
            <MenuItemIndicator className="ms-auto flex ps-4 text-ink">
                <Icon name="check" />
            </MenuItemIndicator>
        </BaseMenuRadioItem>
    );
}

export function MenuGroupLabel({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseMenuGroupLabel>>) {
    return (
        <BaseMenuGroupLabel
            className={cn("px-2.5 pt-2 pb-1 text-help font-semibold text-muted", className)}
            {...props}
        />
    );
}

export function MenuSeparator({ className, ...props }: WithClass<ComponentProps<typeof BaseMenuSeparator>>) {
    return <BaseMenuSeparator className={cn("-mx-1.5 my-1.5 h-px bg-line-strong", className)} {...props} />;
}
