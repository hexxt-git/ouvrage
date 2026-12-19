import { useTranslation } from "react-i18next";
import { cn } from "@ouvrage/ui/cn";
import { NumberInput } from "@ouvrage/ui/number-input";
import { Slider, SliderControl, SliderIndicator, SliderThumb, SliderTrack } from "@ouvrage/ui/slider";
import { amountText, numberIn } from "../answers";
import type { InputProps } from "./input-props";

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** An amount to type or to drag, or both ends of a range. The line can't go past its ends; the fields can. */
export function AmountInput({ input, value, onChange, labelledBy }: InputProps<"amount">) {
    const { t, i18n } = useTranslation();
    const { unit, min, max, step, range, per } = input;
    const locale = i18n.resolvedLanguage ?? "en";
    const touched = value.length > 0;
    const at = (share: number) => min + Math.round(((max - min) * share) / step) * step;
    const shown = (touched ? value : range ? [at(0.35), at(0.6)] : [at(0.5)])
        .map((number) => clamp(number, min, max))
        .toSorted((a, b) => a - b);

    function type(index: number, number: number | null) {
        if (!range) return onChange(number === null ? [] : [number]);
        if (number === null) return;
        // The other end starts on the number typed, until it gets its own.
        const next = touched ? [...value] : [number, number];
        next[index] = number;
        onChange(next);
    }

    const field = (index: number, label?: string) => (
        <NumberInput
            label={label ?? t("interview.amount.value", { unit })}
            placeholder="0"
            min={0}
            step={1}
            largeStep={step}
            locale={locale}
            value={value[index] ?? null}
            onValueChange={(number) => type(index, number)}
            className="h-14 w-36"
            inputClassName="px-4 text-2xl font-bold tracking-[-0.01em]"
        />
    );

    return (
        <div role="group" aria-labelledby={labelledBy} className="flex flex-col gap-2">
            <div
                className="flex flex-wrap items-center gap-x-3 gap-y-2 font-display text-base font-medium text-muted"
                onBlur={({ currentTarget, relatedTarget }) => {
                    // Put in order only once both are typed: between the two, the ends would swap under the cursor.
                    if (!range || !touched || currentTarget.contains(relatedTarget)) return;
                    if (value[0]! > value[1]!) onChange(value.toSorted((a, b) => a - b));
                }}
            >
                {field(0, range ? t("interview.amount.from", { unit }) : undefined)}
                {range && (
                    <>
                        <span>{t("interview.amount.to")}</span>
                        {field(1, t("interview.amount.upTo", { unit }))}
                    </>
                )}
                <span className="text-ink">{unit}</span>
            </div>
            <div className="px-1.5 pt-2">
                <Slider
                    aria-labelledby={labelledBy}
                    min={min}
                    max={max}
                    step={step}
                    locale={locale}
                    format={(number) => `${numberIn(locale, number)} ${unit}`}
                    value={shown}
                    onValueChange={(next) => onChange([...next])}
                >
                    <SliderControl>
                        <SliderTrack>
                            {range ? (
                                <SliderIndicator className={cn(!touched && "opacity-0")} />
                            ) : (
                                touched && (
                                    <span
                                        aria-hidden="true"
                                        className="absolute inset-y-0 start-0 rounded-xs bg-brand"
                                        style={{ width: `${((shown[0]! - min) / (max - min)) * 100}%` }}
                                    />
                                )
                            )}
                            {shown.map((_, index) => (
                                <SliderThumb
                                    key={index}
                                    index={index}
                                    aria-label={
                                        range
                                            ? t(
                                                  index
                                                      ? "interview.amount.slideTo"
                                                      : "interview.amount.slideFrom",
                                              )
                                            : t("interview.amount.slide")
                                    }
                                    className={cn(!touched && "bg-muted")}
                                />
                            ))}
                        </SliderTrack>
                    </SliderControl>
                </Slider>
                <div
                    aria-hidden="true"
                    className="-mx-1.5 flex justify-between font-display text-sm font-medium text-muted tabular-nums"
                >
                    <span>{numberIn(locale, min)}</span>
                    <span>{numberIn(locale, max)}</span>
                </div>
            </div>
            {per && (
                <p className="mt-2 flex min-h-11 items-center rounded-button bg-band px-4 font-display text-[15px] font-medium text-ink-soft tabular-nums">
                    {touched
                        ? t("interview.amount.per", {
                              amount: amountText(
                                  value.map((number) => number / per.count),
                                  { t, locale },
                              ),
                              unit: per.unit,
                              each: per.label,
                          })
                        : t("interview.amount.perEmpty", { each: per.label })}
                </p>
            )}
        </div>
    );
}
