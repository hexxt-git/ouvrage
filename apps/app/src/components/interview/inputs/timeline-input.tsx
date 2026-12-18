import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@ouvrage/ui/cn";
import { Input } from "@ouvrage/ui/input";
import { Slider, SliderControl, SliderThumb, SliderTrack } from "@ouvrage/ui/slider";
import { monthName, place, readMonth, toCount, toMonth } from "../months";
import type { InputProps } from "./input-props";

const rowClass =
    "grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-x-4 @lg:grid-cols-[9.5rem_minmax(0,1fr)_7.5rem]";

/** One line per moment, on the same years. Moving one past another pushes it along. */
export function TimelineInput({ input, value, onChange, labelledBy }: InputProps<"timeline">) {
    const { t, i18n } = useTranslation();
    const locale = i18n.resolvedLanguage ?? "en";
    const [from, to] = [toCount(input.from), toCount(input.to)];
    const touched = value.length > 0;
    const months = touched
        ? value
        : input.milestones.map((_, index) =>
              toMonth(from + Math.round(((to - from) * (index + 1)) / (input.milestones.length + 1))),
          );
    const percent = (count: number) => ((count - from) / (to - from)) * 100;
    const years = Array.from(
        { length: Math.floor(to / 12) - Math.ceil(from / 12) + 1 },
        (_, index) => Math.ceil(from / 12) + index,
    );

    return (
        <div role="group" aria-labelledby={labelledBy} className="flex flex-col font-display">
            <div aria-hidden="true" className={cn(rowClass, "hidden h-7 @lg:grid")}>
                <span className="relative col-start-2 mx-1.5 h-full">
                    {years.map((year) => (
                        <span
                            key={year}
                            className="absolute top-0 ps-1.5 text-sm font-medium text-muted tabular-nums"
                            style={{ insetInlineStart: `${percent(year * 12)}%` }}
                        >
                            {year}
                        </span>
                    ))}
                </span>
            </div>
            {input.milestones.map((name, index) => {
                const month = months[index]!;
                const count = toCount(month);
                const before = index ? toCount(months[index - 1]!) : count;
                const set = (next: string) => onChange(place(months, index, next));
                return (
                    <div
                        key={name}
                        className={cn(
                            rowClass,
                            "min-h-15 border-t border-table-line py-2 @lg:items-stretch @lg:py-0",
                        )}
                    >
                        <span className="flex min-w-0 flex-col justify-center @lg:py-2">
                            <span className="text-[15px] leading-5 font-semibold text-balance text-ink">
                                {name}
                            </span>
                            {index > 0 && touched && (
                                <span className="text-sm font-medium text-muted tabular-nums">
                                    {t("interview.timeline.later", { count: count - before })}
                                </span>
                            )}
                        </span>
                        <span className="relative order-last col-span-2 mx-1.5 flex self-stretch @lg:order-none @lg:col-span-1">
                            {years.map((year) => (
                                <span
                                    key={year}
                                    aria-hidden="true"
                                    className="absolute inset-y-0 w-px bg-table-line"
                                    style={{ insetInlineStart: `${percent(year * 12)}%` }}
                                />
                            ))}
                            <Slider
                                min={from}
                                max={to}
                                step={1}
                                largeStep={12}
                                format={(number) => monthName(toMonth(number), locale, "long")}
                                value={Math.min(Math.max(count, from), to)}
                                onValueChange={(next) => set(toMonth(next))}
                                render={<span className="flex w-full self-center" />}
                            >
                                <SliderControl>
                                    <SliderTrack className="bg-transparent">
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                "absolute inset-y-0 rounded-xs bg-brand",
                                                !touched && "opacity-0",
                                            )}
                                            style={{
                                                insetInlineStart: `${percent(before)}%`,
                                                width: `${percent(count) - percent(before)}%`,
                                            }}
                                        />
                                        <SliderThumb
                                            aria-label={t("interview.timeline.drag", { name })}
                                            className={cn(!touched && "bg-muted")}
                                        />
                                    </SliderTrack>
                                </SliderControl>
                            </Slider>
                        </span>
                        <MonthInput
                            label={t("interview.timeline.month", { name })}
                            month={touched ? month : null}
                            locale={locale}
                            onMonth={set}
                        />
                    </div>
                );
            })}
        </div>
    );
}

/** A month typed the way people write one. It goes back to the last good one when left half-written. */
function MonthInput({
    label,
    month,
    locale,
    onMonth,
}: {
    label: string;
    month: string | null;
    locale: string;
    onMonth: (month: string) => void;
}) {
    const { t } = useTranslation();
    const shown = month ? monthName(month, locale) : "";
    const [typed, setTyped] = useState<string | null>(null);

    function finish() {
        const read = typed === null ? undefined : readMonth(typed, locale);
        setTyped(null);
        if (read && read !== month) onMonth(read);
    }

    return (
        <Input
            aria-label={label}
            placeholder={t("interview.timeline.placeholder")}
            value={typed ?? shown}
            onValueChange={(text, { source }) => {
                const read = source === "agent" ? readMonth(text, locale) : undefined;
                if (read) onMonth(read);
                else setTyped(text);
            }}
            onFocus={(event) => event.currentTarget.select()}
            onBlur={finish}
            onKeyDown={(event) => {
                if (event.key !== "Enter" || typed === null || event.metaKey || event.ctrlKey) return;
                event.preventDefault();
                finish();
            }}
            className="h-10 self-center border-edge px-3 text-[15px] font-semibold tracking-normal tabular-nums"
        />
    );
}
