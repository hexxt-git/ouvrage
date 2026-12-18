import type { ComponentProps } from "react";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { cn } from "../libs/cn";

/** `secondary` is white-on-tinted: never on a `surface` background, where it vanishes. Use `outline` there. */
const VARIANTS = {
    primary: "border border-surface bg-brand shadow-[0_1px_0_0] shadow-brand hover:bg-brand-hover",
    secondary: "border border-surface shadow-[0_1px_0_0] shadow-brand hover:bg-surface",
    outline: "border border-edge hover:bg-hover",
    ghost: "hover:bg-hover",
    danger: "bg-danger text-danger-ink hover:bg-danger/90",
} as const;

const SIZES = {
    md: "h-9.5 px-4.5",
    lg: "h-12 px-6",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;
export type ButtonSize = keyof typeof SIZES;

export const buttonClass = (
    variant: ButtonVariant = "primary",
    size: ButtonSize = "md",
    className?: string,
) =>
    cn(
        "inline-flex items-center justify-center gap-2 rounded-button font-display text-button font-semibold text-brand-ink",
        "outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        "data-disabled:cursor-not-allowed data-disabled:opacity-60 data-pending:cursor-progress",
        VARIANTS[variant],
        SIZES[size],
        className,
    );

export type ButtonProps = Omit<ComponentProps<typeof BaseButton>, "className"> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    className?: string;
};

export function Button({ variant, size, className, ...props }: ButtonProps) {
    return <BaseButton className={buttonClass(variant, size, className)} {...props} />;
}
