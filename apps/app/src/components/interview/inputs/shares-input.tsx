import { useTranslation } from "react-i18next";
import type { AnswerValues } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { NumberInput } from "@ouvrage/ui/number-input";
import { Slider, SliderControl, SliderThumb, SliderTrack } from "@ouvrage/ui/slider";
import type { InputProps } from "./input-props";
import { tintOf } from "./quantities-input";

type Shares = AnswerValues["shares"];

/** Gives one item its share and takes the difference from those after it, then from those before. */
function giveShare(shares: Shares, index: number, share: number, total: number): Shares {
    const wanted = Math.min(Math.max(share, 0), total);
    let owed = wanted - shares[index]!.share;
    const next = shares.map((entry) => ({ ...entry }));
    next[index]!.share = wanted;
    const places = shares.map((_, at) => at);
    for (const at of [...places.slice(index + 1), ...places.slice(0, index).reverse()]) {
        const taken = owed < 0 ? owed : Math.min(owed, next[at]!.share);
        next[at]!.share -= taken;
        owed -= taken;
    }
    return next;
}

/** A whole cut into parts: the cuts drag along the bar, the parts can be typed, and they always add up. */
export function SharesInput({ input, value, onChange, labelledBy }: InputProps<"shares">) {
    const { t, i18n } = useTranslation();
    const { unit, total, step } = input;
    const cuts = value
        .slice(0, -1)
        .map((_, index) => value.slice(0, index + 1).reduce((sum, { share }) => sum + share, 0));
    return (
        <div role="group" aria-labelledby={labelledBy} className="flex flex-col gap-2 font-display">
            <div className="px-1.5">
                <Slider
                    aria-labelledby={labelledBy}
                    min={0}
                    max={total}
                    step={step}
                    value={cuts}
                    onValueChange={(next) =>
                        onChange(
                            value.map(({ item }, index) => ({
                                item,
                                share: (next[index] ?? total) - (next[index - 1] ?? 0),
                            })),
                        )
                    }
                >
                    <SliderControl className="h-14">
                        <SliderTrack className="h-9 rounded-md bg-transparent">
                            <span
                                aria-hidden="true"
                                className="absolute inset-0 flex overflow-hidden rounded-md"
                            >
                                {value.map(({ item, share }, index) => (
                                    <span
                                        key={item}
                                        className={tintOf(index)}
                                        style={{ width: `${(share / total) * 100}%` }}
                                    />
                                ))}
                            </span>
                            {cuts.map((_, index) => (
                                <SliderThumb
                                    key={index}
                                    index={index}
                                    aria-label={t("interview.shares.cut", {
                                        before: value[index]!.item,
                                        after: value[index + 1]!.item,
                                    })}
                                    className="h-11 w-2.5"
                                />
                            ))}
                        </SliderTrack>
                    </SliderControl>
                </Slider>
            </div>
            <ul className="flex flex-col">
                {value.map(({ item, share }, index) => (
                    <li
                        key={item}
                        className="flex min-h-13 items-center gap-3 border-t border-table-line first:border-t-0"
                    >
                        <span
                            aria-hidden="true"
                            className={cn("size-3 shrink-0 rounded-[3px]", tintOf(index))}
                        />
                        <span className="min-w-0 flex-1 text-[15px] leading-5 font-semibold text-ink">
                            {item}
                        </span>
                        <NumberInput
                            label={t("interview.shares.share", { name: item })}
                            min={0}
                            max={total}
                            step={1}
                            largeStep={5}
                            locale={i18n.resolvedLanguage}
                            value={share}
                            onValueChange={(next) =>
                                next !== null && onChange(giveShare(value, index, next, total))
                            }
                            className="h-9.5 w-18"
                            inputClassName="px-2 text-end"
                        />
                        <span className="w-12 text-[15px] font-medium text-muted">{unit}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
