import type { ComponentProps } from "react";
import { Checkbox as BaseCheckbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { cn } from "../libs/cn";
import { Icon } from "./icon";

/** A box to tick in a form. Name it with the label around it or a `FieldLabel`. */
export function Checkbox({
    className,
    ...props
}: Omit<ComponentProps<typeof BaseCheckbox>, "className" | "children"> & { className?: string }) {
    return (
        <BaseCheckbox
            className={cn(
                "flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-[5px] border-[1.5px] border-graphite/45 bg-surface text-surface transition-colors outline-none",
                "data-checked:border-ink data-checked:bg-ink data-invalid:border-danger data-disabled:opacity-60",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                className,
            )}
            {...props}
        >
            <CheckboxIndicator aria-hidden="true" className="flex">
                <Icon name="check" className="size-3.5" />
            </CheckboxIndicator>
        </BaseCheckbox>
    );
}
