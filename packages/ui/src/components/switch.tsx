import type { ComponentProps } from "react";
import { Switch as BaseSwitch, SwitchThumb } from "@ui-sdk/react/switch";
import { cn } from "../libs/cn";

/** On or off, at once. Needs a label part or an `aria-label`. */
export function Switch({
    className,
    ...props
}: Omit<ComponentProps<typeof BaseSwitch>, "className" | "children"> & { className?: string }) {
    return (
        <BaseSwitch
            className={cn(
                "group/switch flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-button border border-graphite/30 bg-hover p-0.5 outline-none transition-colors",
                "hover:border-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                "data-checked:border-ink data-checked:bg-ink data-disabled:cursor-default data-disabled:opacity-60",
                className,
            )}
            {...props}
        >
            <SwitchThumb className="size-5.5 rounded-[5px] bg-graphite transition-[translate,background-color] duration-150 group-data-checked/switch:translate-x-5 group-data-checked/switch:bg-surface motion-reduce:transition-none rtl:group-data-checked/switch:-translate-x-5" />
        </BaseSwitch>
    );
}
