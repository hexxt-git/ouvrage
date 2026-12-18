import type { ComponentProps } from "react";
import {
    NumberInput as BaseNumberInput,
    NumberInputControl,
    NumberInputDecrement,
    NumberInputGroup,
    NumberInputIncrement,
} from "@ui-sdk/react/number-input";
import { cn } from "../libs/cn";
import { Icon } from "./icon";
import { controlClass } from "./input";

const stepClass = cn(
    "flex h-full w-9 shrink-0 cursor-pointer items-center justify-center text-ink-soft outline-none transition-colors",
    "hover:bg-hover hover:text-ink focus-visible:bg-hover data-disabled:cursor-default data-disabled:opacity-35",
);

export type NumberInputProps = Omit<ComponentProps<typeof BaseNumberInput>, "className" | "children"> & {
    /** The field's own name; a visible label can give it instead, inside a Field. */
    label?: string;
    /** Names for the step buttons, which show when both are given. */
    steps?: { less: string; more: string };
    placeholder?: string;
    className?: string;
    inputClassName?: string;
};

/** A number to type, with step buttons when they help. */
export function NumberInput({
    label,
    steps,
    placeholder,
    className,
    inputClassName,
    ...props
}: NumberInputProps) {
    return (
        <BaseNumberInput {...props}>
            <NumberInputGroup
                className={cn(
                    controlClass,
                    "flex h-11 items-center overflow-hidden border-edge px-0 tracking-normal",
                    "has-[input:focus-visible]:border-ring/40 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring/15",
                    className,
                )}
            >
                {steps && (
                    <NumberInputDecrement aria-label={steps.less} className={stepClass}>
                        <Icon name="minus" />
                    </NumberInputDecrement>
                )}
                <NumberInputControl
                    aria-label={label}
                    placeholder={placeholder}
                    className={cn(
                        "h-full w-full min-w-0 bg-transparent px-3 font-display text-base font-semibold text-ink tabular-nums outline-none placeholder:text-ink-soft/55",
                        steps && "px-1 text-center",
                        inputClassName,
                    )}
                />
                {steps && (
                    <NumberInputIncrement aria-label={steps.more} className={stepClass}>
                        <Icon name="add" />
                    </NumberInputIncrement>
                )}
            </NumberInputGroup>
        </BaseNumberInput>
    );
}
