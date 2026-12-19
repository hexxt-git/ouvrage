import { useRef, type ComponentProps } from "react";
import {
    CalendarDay,
    CalendarGrid,
    CalendarHeading,
    CalendarNext,
    CalendarPrevious,
    CalendarWeekday,
    CalendarWeekdays,
    CalendarWeeks,
    DatePicker as BaseDatePicker,
    DatePickerClear,
    DatePickerContent,
    DatePickerInput,
    DatePickerTrigger,
} from "@ui-sdk/react/date-picker";
import { cn } from "../libs/cn";
import { boxAnchor, POPUP_GAP, sheetClass } from "../libs/popup";
import { Icon } from "./icon";
import { controlClass } from "./input";

const iconButton =
    "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-button text-ink-soft outline-none transition-colors hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ring data-disabled:pointer-events-none data-disabled:opacity-40";

/**
 * A date, typed or picked in a calendar. Values are like 2027-01-15, null while there is none. Inside a `Field` its
 * label names it.
 */
export function DatePicker({
    value,
    onValueChange,
    clearLabel,
    className,
    ...props
}: Omit<
    ComponentProps<typeof BaseDatePicker>,
    "children" | "className" | "mode" | "value" | "onValueChange"
> & {
    value: string | null;
    onValueChange: (value: string | null) => void;
    /** What the button that empties it does. */
    clearLabel: string;
    className?: string;
}) {
    const box = useRef<HTMLDivElement>(null);
    return (
        <BaseDatePicker
            value={value}
            onValueChange={(next) => onValueChange(typeof next === "string" ? next : null)}
            weekdayFormat="two-letter"
            presentation="auto"
            {...props}
        >
            <div
                ref={box}
                className={cn(
                    controlClass,
                    "flex h-10 items-center gap-0.5 pe-1 ps-0 has-[input:focus-visible]:border-ring/40 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring/15 has-[input[data-invalid]]:border-danger has-[input:disabled]:opacity-60",
                    className,
                )}
            >
                <DatePickerInput className="h-full min-w-0 flex-1 rounded-control bg-transparent ps-3 text-sm tracking-normal tabular-nums outline-none placeholder:text-ink-soft/55" />
                <DatePickerClear aria-label={clearLabel} className={cn(iconButton, "data-empty:hidden")}>
                    <Icon name="add" className="size-4 rotate-45" />
                </DatePickerClear>
                <DatePickerTrigger className={cn(iconButton, "data-open:bg-hover data-open:text-ink")}>
                    <Icon name="calendar" className="size-4.5" />
                </DatePickerTrigger>
            </div>
            <DatePickerContent
                align="start"
                sideOffset={POPUP_GAP}
                anchor={boxAnchor(() => box.current)}
                className={cn(
                    "w-(--anchor-width) min-w-68 rounded-card border border-edge bg-surface shadow-float p-2.5 font-display text-ink outline-none",
                    "origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-settle",
                    "data-starting-style:scale-96 data-starting-style:opacity-0 data-ending-style:scale-96 data-ending-style:opacity-0 motion-reduce:transition-none",
                    sheetClass,
                )}
            >
                <div className="flex items-center justify-between pb-2">
                    <CalendarPrevious className={iconButton}>
                        <Icon name="chevron-down" className="rotate-90 rtl:-rotate-90" />
                    </CalendarPrevious>
                    <CalendarHeading className="text-[15px] font-bold first-letter:uppercase" />
                    <CalendarNext className={iconButton}>
                        <Icon name="chevron-down" className="-rotate-90 rtl:rotate-90" />
                    </CalendarNext>
                </div>
                <CalendarGrid className="w-full table-fixed border-separate border-spacing-0.5 tabular-nums">
                    <CalendarWeekdays>
                        {(index) => (
                            <CalendarWeekday
                                index={index}
                                className="h-9 text-[13px] font-medium text-muted"
                            />
                        )}
                    </CalendarWeekdays>
                    <CalendarWeeks>
                        {(cell) => (
                            <CalendarDay
                                value={cell.date}
                                className={cn(
                                    "h-9 in-sheet:h-11 cursor-pointer rounded-button text-center text-sm font-medium text-ink outline-none transition-colors",
                                    "hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring data-outside:text-muted data-today:font-bold data-today:ring-1 data-today:ring-line-strong data-today:ring-inset",
                                    "data-selected:bg-link/14 data-selected:font-bold data-selected:text-link data-disabled:cursor-default data-disabled:opacity-40",
                                )}
                            />
                        )}
                    </CalendarWeeks>
                </CalendarGrid>
            </DatePickerContent>
        </BaseDatePicker>
    );
}
