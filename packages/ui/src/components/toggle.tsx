import type { ComponentProps } from "react";
import { Toggle as BaseToggle, ToggleGroup } from "@ui-sdk/react/toggle";
import { cn } from "../libs/cn";
import { Icon } from "./icon";

type WithClass<T> = Omit<T, "className"> & { className?: string };

/** One tab stop for a row of toggles, with the arrow keys inside. */
export { ToggleGroup };

/** A square that is marked or not, for grids of them. Needs an `aria-label` that says its row and column. */
export function ToggleMark({
    className,
    ...props
}: Omit<WithClass<ComponentProps<typeof BaseToggle>>, "children">) {
    return (
        <BaseToggle
            className={cn(
                "group/mark flex size-7 cursor-pointer items-center justify-center rounded-md border border-graphite/30 bg-surface outline-none transition-colors",
                "hover:border-ink hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                "data-pressed:border-ink data-pressed:bg-ink data-pressed:text-surface",
                className,
            )}
            {...props}
        >
            <Icon name="check" className="opacity-0 group-data-pressed/mark:opacity-100" />
        </BaseToggle>
    );
}
