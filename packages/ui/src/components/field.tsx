import { createContext, use, type ComponentProps, type ReactNode } from "react";
import {
    Field as BaseField,
    FieldDescription as BaseFieldDescription,
    FieldError as BaseFieldError,
    FieldLabel as BaseFieldLabel,
} from "@ui-sdk/react/field";
import { cn } from "../libs/cn";
import { useFieldValidation, type Problem } from "../libs/field-validation";
import { Icon } from "./icon";

type WithClass<T> = Omit<T, "className"> & { className?: string };

const ProblemContext = createContext<Problem | null>(null);

export type FieldProps = Omit<WithClass<ComponentProps<typeof BaseField>>, "ref"> & {
    /** A rule the native constraints can't express: returns the message, which also blocks the submit. */
    check?: (value: string) => string | undefined;
    /** Another field's value this one is checked against; a change hides this field's error. */
    dependsOn?: unknown;
};

/**
 * Its error shows when focus leaves it or on submit, and hides on the next input. Set `invalid` only
 * for an error from the server.
 */
export function Field({ className, invalid, check, dependsOn, ...props }: FieldProps) {
    const { ref, problem } = useFieldValidation({ check, dependsOn });
    return (
        <ProblemContext value={problem}>
            <BaseField
                ref={ref}
                invalid={invalid ?? problem !== null}
                className={cn("flex flex-col gap-2", className)}
                {...props}
            />
        </ProblemContext>
    );
}

export function FieldLabel({ className, ...props }: WithClass<ComponentProps<typeof BaseFieldLabel>>) {
    return (
        <BaseFieldLabel
            className={cn(
                "font-display text-label font-semibold text-ink data-disabled:text-muted",
                className,
            )}
            {...props}
        />
    );
}

export function FieldDescription({
    className,
    children,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseFieldDescription>>, "children"> & { children: ReactNode }) {
    return (
        <BaseFieldDescription
            className={cn(
                "flex items-center gap-1 font-display text-help font-medium text-ink-soft",
                className,
            )}
            {...props}
        >
            <Icon name="info" className="text-muted" />
            <span className="flex-1">{children}</span>
        </BaseFieldDescription>
    );
}

export function FieldError({ className, match, ...props }: WithClass<ComponentProps<typeof BaseFieldError>>) {
    const problem = use(ProblemContext);
    return (
        <BaseFieldError
            // ui-sdk doesn't resolve a named match while the field's `invalid` is set.
            match={typeof match === "string" ? match === problem : match}
            className={cn("font-display text-help font-medium text-danger", className)}
            {...props}
        />
    );
}
