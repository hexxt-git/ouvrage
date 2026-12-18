import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip";
import type { ComponentProps } from "react";
import { cn } from "../libs/cn";
import { Button } from "./button";
import { Icon, type IconName } from "./icon";

/** A button with only an icon; its name shows on hover and focus. */
export function IconButton({
    icon,
    label,
    shortcut,
    side = "bottom",
    iconClassName,
    className,
    ...props
}: Omit<ComponentProps<typeof Button>, "children" | "aria-label"> & {
    icon: IconName;
    label: string;
    /** The keys that do the same, as they are read: "Alt ↓". */
    shortcut?: string;
    side?: ComponentProps<typeof TooltipContent>["side"];
    iconClassName?: string;
}) {
    return (
        <Tooltip type="label">
            <TooltipTrigger
                render={
                    <Button
                        variant="ghost"
                        className={cn("size-9 shrink-0 p-0 text-ink-soft hover:text-ink", className)}
                        {...props}
                    />
                }
                aria-label={label}
            >
                <Icon name={icon} className={iconClassName} />
            </TooltipTrigger>
            <TooltipContent
                side={side}
                sideOffset={6}
                aria-label={label}
                className="rounded-button bg-ink px-2.5 py-1.5 font-display text-[13px] leading-4.5 font-medium text-surface transition-opacity duration-100 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none"
            >
                {label}
                {shortcut && <span className="ms-2 opacity-65">{shortcut}</span>}
            </TooltipContent>
        </Tooltip>
    );
}
