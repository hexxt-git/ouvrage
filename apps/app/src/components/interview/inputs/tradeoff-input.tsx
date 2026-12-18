import { useTranslation } from "react-i18next";
import { ChoiceRadio, ChoiceRadioGroup } from "@ouvrage/ui/choice";
import type { InputProps } from "./input-props";

/** Pairs to choose between: one side, the other, or both. */
export function TradeoffInput({ input, value, onChange, labelledBy }: InputProps<"tradeoff">) {
    const { t } = useTranslation();
    return (
        <div role="group" aria-labelledby={labelledBy} className="flex flex-col gap-5 @lg:gap-2.5">
            {input.axes.map(({ id, from, to }) => {
                const lean = value[id];
                return (
                    <ChoiceRadioGroup
                        key={id}
                        aria-label={t("interview.tradeoff.axis", { from, to })}
                        value={lean === undefined ? null : String(Math.sign(lean))}
                        onValueChange={(side) => onChange({ ...value, [id]: Number(side) * 2 })}
                        className="grid grid-cols-1 gap-2.5 @lg:grid-cols-3"
                    >
                        {[
                            { side: "-1", label: from },
                            { side: "1", label: to },
                            { side: "0", label: t("interview.tradeoff.same") },
                        ].map(({ side, label }) => (
                            <ChoiceRadio
                                key={side}
                                value={side}
                                className="h-auto min-h-13 min-w-0 gap-3 px-4 py-2.5"
                            >
                                <span className="text-[15px] leading-5 font-semibold tracking-normal text-ink">
                                    {label}
                                </span>
                            </ChoiceRadio>
                        ))}
                    </ChoiceRadioGroup>
                );
            })}
        </div>
    );
}
