import type { ComponentProps } from "react";
import { OTPInput as BaseOTPInput, OTPInputGroup, OTPInputSlot } from "@ui-sdk/react/otp-input";
import { cn } from "../libs/cn";

type WithClass<T> = Omit<T, "className"> & { className?: string };

/** One slot per digit, sharing the full width, over a single native input; name it with a Field or `aria-label`. */
export function OTPInput({
    className,
    maxLength = 6,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseOTPInput>>, "children">) {
    return (
        <BaseOTPInput
            maxLength={maxLength}
            pattern="digits"
            inputMode="numeric"
            autoComplete="one-time-code"
            className={cn("flex w-full", className)}
            {...props}
        >
            <OTPInputGroup className="flex w-full gap-2.5">
                {Array.from({ length: maxLength }, (_, index) => (
                    <OTPInputSlot
                        key={index}
                        index={index}
                        className={cn(
                            "relative flex h-14 min-w-0 flex-1 items-center justify-center rounded-control border border-line bg-surface",
                            "font-display text-[22px] font-semibold text-ink tabular-nums transition-colors",
                            "data-active:border-ring/40 data-active:ring-2 data-active:ring-ring/15",
                            "data-fake-caret:after:h-6 data-fake-caret:after:w-px data-fake-caret:after:animate-pulse data-fake-caret:after:bg-ink",
                        )}
                    />
                ))}
            </OTPInputGroup>
        </BaseOTPInput>
    );
}
