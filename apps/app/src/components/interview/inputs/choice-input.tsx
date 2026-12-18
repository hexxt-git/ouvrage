import { useTranslation } from "react-i18next";
import type { QuestionOption } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { ChoiceCheckbox, ChoiceCheckboxGroup, ChoiceRadio, ChoiceRadioGroup } from "@ouvrage/ui/choice";
import { RichText } from "@/components/common/rich-text/rich-text";
import { OTHER } from "../answers";
import type { InputProps } from "./input-props";

const rowClass = "h-auto min-h-13 min-w-0 gap-3 px-4 py-2.5";

/** Cards to pick from: one under the other when they explain themselves, else side by side. */
export function ChoiceInput({ input, value, onChange, labelledBy }: InputProps<"choice">) {
    const { t } = useTranslation();
    const { options, multiple } = input;
    const listed: QuestionOption[] = input.other
        ? [...options, { value: OTHER, label: t("interview.choice.other") }]
        : options;
    const explained = options.some(({ hint }) => hint);
    const groupClass = cn("grid grid-cols-1 gap-2.5", !explained && "@md:grid-cols-2");
    const body = ({ label, hint }: QuestionOption) => (
        <span className="flex flex-col tracking-normal">
            <span className="text-[15px] leading-5.5 font-semibold text-ink">{label}</span>
            {hint && <span className="text-sm leading-5 font-medium text-muted">{hint}</span>}
        </span>
    );
    return (
        <div className="flex flex-col gap-2.5">
            {multiple ? (
                <ChoiceCheckboxGroup
                    aria-labelledby={labelledBy}
                    className={groupClass}
                    value={value.picked}
                    onValueChange={(picked) => onChange({ ...value, picked })}
                >
                    {listed.map((option) => (
                        <ChoiceCheckbox key={option.value} value={option.value} className={rowClass}>
                            {body(option)}
                        </ChoiceCheckbox>
                    ))}
                </ChoiceCheckboxGroup>
            ) : (
                <ChoiceRadioGroup
                    aria-labelledby={labelledBy}
                    className={groupClass}
                    value={value.picked[0] ?? null}
                    onValueChange={(picked) => onChange({ ...value, picked: picked ? [picked] : [] })}
                >
                    {listed.map((option) => (
                        <ChoiceRadio key={option.value} value={option.value} className={rowClass}>
                            {body(option)}
                        </ChoiceRadio>
                    ))}
                </ChoiceRadioGroup>
            )}
            {value.picked.includes(OTHER) && (
                <RichText
                    single
                    autoFocus={!value.other}
                    aria-label={t("interview.choice.otherLabel")}
                    placeholder={t("interview.choice.otherPlaceholder")}
                    value={value.other}
                    onValueChange={(other) => onChange({ ...value, other })}
                    className="py-2.5"
                />
            )}
        </div>
    );
}
