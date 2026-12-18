import type { ComponentProps } from "react";
import {
    Field as BaseField,
    FieldDescription as BaseFieldDescription,
    FieldError as BaseFieldError,
    FieldLabel as BaseFieldLabel,
} from "@ui-sdk/react/field";
import { cn } from "../libs/cn";

type WithClass<T> = Omit<T, "className"> & { className?: string };

export function Field({ className, ...props }: WithClass<ComponentProps<typeof BaseField>>) {
    return <BaseField className={cn("flex flex-col gap-1.5", className)} {...props} />;
}

export function FieldLabel({ className, ...props }: WithClass<ComponentProps<typeof BaseFieldLabel>>) {
    return (
        <BaseFieldLabel
            className={cn("text-sm font-medium text-ink data-disabled:text-muted", className)}
            {...props}
        />
    );
}

export function FieldDescription({
    className,
    ...props
}: WithClass<ComponentProps<typeof BaseFieldDescription>>) {
    return <BaseFieldDescription className={cn("text-xs text-muted", className)} {...props} />;
}

export function FieldError({ className, ...props }: WithClass<ComponentProps<typeof BaseFieldError>>) {
    return <BaseFieldError className={cn("text-xs font-medium text-danger", className)} {...props} />;
}
