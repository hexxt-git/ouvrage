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
    "w-full rounded-control border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted",
    "outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40",
    "data-invalid:border-danger data-disabled:opacity-60",
);

type WithClass<T> = Omit<T, "className"> & { className?: string };

export function Input({ className, ...props }: WithClass<ComponentProps<typeof BaseInput>>) {
    return <BaseInput className={cn(controlClass, "h-9", className)} {...props} />;
}

export function Textarea({ className, ...props }: WithClass<ComponentProps<typeof BaseTextarea>>) {
    return <BaseTextarea className={cn(controlClass, "min-h-24 py-2", className)} {...props} />;
}

export type PasswordInputProps = WithClass<ComponentProps<typeof BasePasswordInput>> & {
    /** The toggle's name; `aria-pressed` tells whether the password is shown. */
    showLabel: string;
    hideLabel: string;
    /** Native attribute of the inner input; agents bypass `minLength`, not `pattern`. */
    pattern?: string;
};

export function PasswordInput({ className, showLabel, hideLabel, pattern, ...props }: PasswordInputProps) {
    return (
        <BasePasswordInput className={cn("relative flex items-center", className)} {...props}>
            <PasswordInputControl pattern={pattern} className={cn(controlClass, "h-9 pe-16")} />
            <PasswordInputToggle
                aria-label={showLabel}
                className="absolute end-1 h-7 rounded-control px-2 text-xs font-medium text-muted hover:text-ink"
            >
                {(state) => <span aria-hidden="true">{state.visible ? hideLabel : showLabel}</span>}
            </PasswordInputToggle>
        </BasePasswordInput>
    );
}
