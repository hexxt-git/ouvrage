import type { ComponentProps } from "react";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { cn } from "../libs/cn";

const VARIANTS = {
    primary: "bg-brand text-brand-ink hover:bg-brand/90",
    secondary: "border border-line bg-surface text-ink hover:bg-ground",
    ghost: "text-ink hover:bg-line/50",
    danger: "bg-danger text-danger-ink hover:bg-danger/90",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;

export const buttonClass = (variant: ButtonVariant = "primary", className?: string) =>
    cn(
        "inline-flex h-9 items-center justify-center gap-2 rounded-control px-4 text-sm font-medium",
        "outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ground",
        "data-disabled:cursor-not-allowed data-disabled:opacity-60 data-pending:cursor-progress",
        VARIANTS[variant],
        className,
    );

export type ButtonProps = Omit<ComponentProps<typeof BaseButton>, "className"> & {
    variant?: ButtonVariant;
    className?: string;
};

export function Button({ variant, className, ...props }: ButtonProps) {
    return <BaseButton className={buttonClass(variant, className)} {...props} />;
}
