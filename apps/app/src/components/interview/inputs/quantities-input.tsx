import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Input } from "@ouvrage/ui/input";
import { NumberInput } from "@ouvrage/ui/number-input";
import { numberIn } from "../answers";
import { Suggestions } from "./chips-input";
import type { InputProps } from "./input-props";

const TINTS = ["bg-graphite/75", "bg-graphite/55", "bg-graphite/40", "bg-graphite/28", "bg-graphite/18"];
export const tintOf = (index: number) => TINTS[index % TINTS.length]!;

/** A list of things with how many of each, against the number there should be when it is known. */
export function QuantitiesInput({ input, value, onChange, labelledBy }: InputProps<"quantities">) {
    const { t, i18n } = useTranslation();
    const locale = i18n.resolvedLanguage ?? "en";
    const [typed, setTyped] = useState("");
    const list = useRef<HTMLUListElement>(null);
    const { unit, total } = input;
    const counted = value.reduce((sum, { count }) => sum + count, 0);
    const whole = Math.max(total ?? 0, counted);
    const left = (total ?? 0) - counted;

    function add(name: string) {
        const line = name.trim();
        setTyped("");
        if (!line || value.some((other) => other.name.toLowerCase() === line.toLowerCase())) return;
        onChange([...value, { name: line, count: 0 }]);
        requestAnimationFrame(() =>
            list.current?.querySelector<HTMLInputElement>("li:last-child input")?.focus(),
        );
    }

    return (
        <div role="group" aria-labelledby={labelledBy} className="flex flex-col gap-3.5 font-display">
            {value.length > 0 && (
                <ul ref={list} className="flex flex-col">
                    {value.map(({ name, count }, index) => (
                        <li
                            key={name}
                            className="flex min-h-14 items-center gap-3 border-b border-table-line"
                        >
                            <span
                                aria-hidden="true"
                                className={cn("size-3 shrink-0 rounded-[3px]", tintOf(index))}
                            />
                            <span className="min-w-0 flex-1 text-[15px] leading-5 font-semibold text-ink">
                                {name}
                            </span>
                            <NumberInput
                                label={t("interview.quantities.count", { name })}
                                steps={{
                                    less: t("interview.quantities.less", { name }),
                                    more: t("interview.quantities.more", { name }),
                                }}
                                min={0}
                                step={1}
                                largeStep={10}
                                locale={locale}
                                placeholder="0"
                                value={count || null}
                                onValueChange={(next) =>
                                    onChange(
                                        value.map((line) =>
                                            line.name === name ? { name, count: next ?? 0 } : line,
                                        ),
                                    )
                                }
                                className="h-10 w-36"
                            />
                            <BaseButton
                                aria-label={t("interview.remove", { name })}
                                onClick={() => onChange(value.filter((line) => line.name !== name))}
                                className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-button text-muted outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                <Icon name="add" className="rotate-45" />
                            </BaseButton>
                        </li>
                    ))}
                </ul>
            )}
            {value.length > 0 && (
                <div className="flex flex-col gap-2">
                    <span aria-hidden="true" className="flex h-2 gap-0.5 overflow-hidden rounded-xs bg-hover">
                        {value.map(({ name, count }, index) => (
                            <span
                                key={name}
                                className={cn(
                                    "transition-[width] duration-150 motion-reduce:transition-none",
                                    tintOf(index),
                                )}
                                style={{ width: whole ? `${(count / whole) * 100}%` : 0 }}
                            />
                        ))}
                    </span>
                    <span className="flex justify-between gap-4 text-[15px] font-semibold text-ink tabular-nums">
                        {total === undefined
                            ? t("interview.quantities.sum", {
                                  count: counted,
                                  total: numberIn(locale, counted),
                                  unit,
                              })
                            : t("interview.quantities.of", {
                                  counted: numberIn(locale, counted),
                                  total: numberIn(locale, total),
                                  unit,
                              })}
                        {total !== undefined && left !== 0 && (
                            <span className="font-medium text-muted">
                                {t(left > 0 ? "interview.quantities.left" : "interview.quantities.over", {
                                    number: numberIn(locale, Math.abs(left)),
                                })}
                            </span>
                        )}
                    </span>
                </div>
            )}
            <Suggestions
                items={input.suggestions.filter((item) => !value.some(({ name }) => name === item))}
                onPick={add}
            />
            <div className="flex gap-2">
                <Input
                    aria-label={t("interview.quantities.other")}
                    placeholder={t("interview.quantities.other")}
                    value={typed}
                    onValueChange={setTyped}
                    onKeyDown={(event) => {
                        if (event.key !== "Enter" || !typed.trim() || event.metaKey || event.ctrlKey) return;
                        event.preventDefault();
                        add(typed);
                    }}
                    className="h-10 max-w-64 border-edge px-3 text-[15px] tracking-normal"
                />
                {typed.trim() && (
                    <Button variant="outline" className="h-10" onClick={() => add(typed)}>
                        {t("interview.add")}
                    </Button>
                )}
            </div>
        </div>
    );
}
