import type { ComponentProps } from "react";
import {
    Dialog,
    DialogBackdrop as BaseBackdrop,
    DialogClose as BaseClose,
    DialogContent as BaseContent,
    DialogDescription as BaseDescription,
    DialogTitle as BaseTitle,
    DialogTrigger,
} from "@ui-sdk/react/dialog";
import { cn } from "../libs/cn";
import { buttonClass, type ButtonVariant } from "./button";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export { Dialog, DialogTrigger };

export function DialogBackdrop({ className, ...props }: WithClass<ComponentProps<typeof BaseBackdrop>>) {
    return (
        <BaseBackdrop
            className={cn(
                "fixed inset-0 bg-black/40 transition-opacity duration-200",
                "data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none",
                className,
            )}
            {...props}
        />
    );
}

/** Flat like every popup: a border, no drop shadow. */
export function DialogContent({ className, ...props }: WithClass<ComponentProps<typeof BaseContent>>) {
    return (
        <BaseContent
            className={cn(
                "fixed top-1/2 left-1/2 w-[min(34rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2",
                "flex flex-col gap-6 rounded-panel border border-edge bg-surface p-7 text-ink shadow-float",
                "transition-[opacity,scale] duration-200 ease-settle data-starting-style:scale-96 data-starting-style:opacity-0",
                "data-ending-style:scale-96 data-ending-style:opacity-0 motion-reduce:transition-none",
                className,
            )}
            {...props}
        />
    );
}

export function DialogTitle({ className, ...props }: WithClass<ComponentProps<typeof BaseTitle>>) {
    return (
        <BaseTitle
            className={cn("font-display text-[22px] leading-7 font-bold tracking-[-0.01em]", className)}
            {...props}
        />
    );
}

export function DialogDescription({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseDescription>>) {
    return (
        <BaseDescription
            className={cn("font-display text-subtitle font-medium text-pretty text-muted", className)}
            {...props}
        />
    );
}

export function DialogClose({
    className,
    variant = "outline",
    ...props
}: WithClass<ComponentProps<typeof BaseClose>> & { variant?: ButtonVariant }) {
    return <BaseClose className={buttonClass(variant, "md", className)} {...props} />;
}
