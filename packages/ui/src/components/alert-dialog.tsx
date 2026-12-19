import type { ComponentProps } from "react";
import {
    AlertDialog,
    AlertDialogBackdrop as BaseBackdrop,
    AlertDialogClose as BaseClose,
    AlertDialogContent as BaseContent,
    AlertDialogDescription as BaseDescription,
    AlertDialogTitle as BaseTitle,
    AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";
import { cn } from "../libs/cn";
import { buttonClass, type ButtonVariant } from "./button";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export { AlertDialog, AlertDialogTrigger };

export function AlertDialogBackdrop({ className, ...props }: WithClass<ComponentProps<typeof BaseBackdrop>>) {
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

export function AlertDialogContent({ className, ...props }: WithClass<ComponentProps<typeof BaseContent>>) {
    return (
        <BaseContent
            className={cn(
                "fixed top-1/2 left-1/2 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2",
                "flex flex-col gap-3 rounded-card border border-edge bg-surface p-6 text-ink shadow-float",
                "transition-[opacity,scale] duration-200 ease-settle data-starting-style:scale-96 data-starting-style:opacity-0",
                "data-ending-style:scale-96 data-ending-style:opacity-0 motion-reduce:transition-none",
                className,
            )}
            {...props}
        />
    );
}

export function AlertDialogTitle({ className, ...props }: WithClass<ComponentProps<typeof BaseTitle>>) {
    return <BaseTitle className={cn("font-display text-label font-semibold", className)} {...props} />;
}

export function AlertDialogDescription({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseDescription>>) {
    return <BaseDescription className={cn("text-sm text-muted", className)} {...props} />;
}

export function AlertDialogClose({
    className,
    variant = "outline",
    ...props
}: WithClass<ComponentProps<typeof BaseClose>> & { variant?: ButtonVariant }) {
    return <BaseClose className={buttonClass(variant, "lg", className)} {...props} />;
}
