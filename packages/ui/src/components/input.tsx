import type { ComponentProps } from "react";
import { Input as BaseInput } from "@ui-sdk/react/input";
import {
    PasswordInput as BasePasswordInput,
    PasswordInputControl,
    PasswordInputToggle,
} from "@ui-sdk/react/password-input";
import { Textarea as BaseTextarea } from "@ui-sdk/react/textarea";
import { cn } from "../libs/cn";

export const controlClass = cn(
    "w-full rounded-control border border-line bg-surface px-4 font-display text-control font-medium text-ink",
    "placeholder:text-ink-soft/55",
    "outline-none transition-colors focus-visible:border-ring/40 focus-visible:ring-2 focus-visible:ring-ring/15",
    "data-invalid:border-danger data-disabled:opacity-60",
);

type WithClass<T> = Omit<T, "className"> & { className?: string };

export function Input({ className, ...props }: WithClass<ComponentProps<typeof BaseInput>>) {
    return <BaseInput className={cn(controlClass, "h-12", className)} {...props} />;
}

export function Textarea({ className, ...props }: WithClass<ComponentProps<typeof BaseTextarea>>) {
    return <BaseTextarea className={cn(controlClass, "min-h-24 py-3", className)} {...props} />;
}

export type PasswordInputProps = WithClass<ComponentProps<typeof BasePasswordInput>> & {
    /** The toggle's accessible name; `aria-pressed` tells whether the password is shown. */
    showLabel: string;
    /** The toggle's visible text in each state. */
    showText: string;
    hideText: string;
    /** Native attribute of the inner input; agents bypass `minLength`, not `pattern`. */
    pattern?: string;
    placeholder?: string;
};

export function PasswordInput({
    className,
    showLabel,
    showText,
    hideText,
    pattern,
    placeholder,
    ...props
}: PasswordInputProps) {
    return (
        <BasePasswordInput className={cn("relative flex items-center", className)} {...props}>
            <PasswordInputControl
                pattern={pattern}
                placeholder={placeholder}
                className={cn(controlClass, "h-12 pe-20")}
            />
            <PasswordInputToggle
                aria-label={showLabel}
                className={cn(
                    "absolute end-2 h-8 rounded-button px-2 font-display text-help font-semibold text-ink-soft",
                    "outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring",
                )}
            >
                {(state) => <span aria-hidden="true">{state.visible ? hideText : showText}</span>}
            </PasswordInputToggle>
        </BasePasswordInput>
    );
}
