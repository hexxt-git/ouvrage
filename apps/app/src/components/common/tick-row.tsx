import type { ReactNode } from "react";
import { Checkbox } from "@ui-sdk/react/checkbox";

/** A row of a list where several things are ticked. */
export function TickRow({
    name,
    note,
    lead,
    checked,
    disabled,
    onCheckedChange,
}: {
    name: string;
    note?: string;
    /** Between the box and the name. */
    lead?: ReactNode;
    checked: boolean;
    disabled?: boolean;
    onCheckedChange: (checked: boolean) => void;
}) {
    return (
        <li>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-2 py-1.5 transition-colors hover:bg-hover has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-inset">
                <Checkbox
                    aria-label={name}
                    checked={checked}
                    disabled={disabled}
                    onCheckedChange={(on) => onCheckedChange(on === true)}
                    className="size-3.5 shrink-0 rounded-[3px] border-2 border-muted/50 bg-clip-padding outline-none transition-colors data-checked:bg-link"
                />
                {lead}
                <span className="flex min-w-0 flex-col font-display leading-5">
                    <span className="truncate text-[15px] font-semibold text-ink">{name}</span>
                    {note && <span className="truncate text-[13px] font-medium text-muted">{note}</span>}
                </span>
            </label>
        </li>
    );
}
