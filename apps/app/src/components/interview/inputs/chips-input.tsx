import { useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Input as BaseInput } from "@ui-sdk/react/input";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { controlClass } from "@ouvrage/ui/input";
import type { InputProps } from "./input-props";

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Short items in one box. Enter or a comma ends an item, Backspace takes the last one back. */
export function ChipsInput({ input, value, onChange, labelledBy }: InputProps<"chips">) {
    const { t } = useTranslation();
    const [typed, setTyped] = useState("");
    const field = useRef<HTMLInputElement>(null);
    const left = input.suggestions.filter((item) => !value.some((chip) => same(chip, item)));

    function add(text: string) {
        const items = text
            .split(/[,;\n]/)
            .map((item) => item.trim())
            .filter((item, index, all) => item && all.findIndex((other) => same(other, item)) === index)
            .filter((item) => !value.some((chip) => same(chip, item)));
        if (items.length) onChange([...value, ...items]);
        setTyped("");
    }

    function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Enter" && typed.trim() && !event.metaKey && !event.ctrlKey) {
            event.preventDefault();
            add(typed);
        } else if (event.key === "Backspace" && !typed && value.length) {
            onChange(value.slice(0, -1));
        }
    }

    return (
        <div className="flex flex-col gap-3.5">
            <div
                onPointerDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    event.preventDefault();
                    field.current?.focus();
                }}
                className={cn(
                    controlClass,
                    "flex min-h-14 cursor-text flex-wrap content-center items-center gap-2 border-edge p-2 tracking-normal",
                    "has-[input:focus-visible]:border-ring/40 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring/15",
                )}
            >
                {value.map((chip) => (
                    <span
                        key={chip}
                        className="flex h-9 max-w-full items-center rounded-md bg-hover ps-3 text-[15px] font-semibold text-ink"
                    >
                        <span className="truncate">{chip}</span>
                        <BaseButton
                            aria-label={t("interview.remove", { name: chip })}
                            onClick={() => {
                                onChange(value.filter((other) => other !== chip));
                                field.current?.focus();
                            }}
                            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            <Icon name="add" className="rotate-45" />
                        </BaseButton>
                    </span>
                ))}
                <BaseInput
                    ref={field}
                    aria-labelledby={labelledBy}
                    placeholder={value.length ? t("interview.chips.more") : input.placeholder}
                    value={typed}
                    onValueChange={(text) => (/[,;]/.test(text) ? add(text) : setTyped(text))}
                    onKeyDown={onKeyDown}
                    onBlur={() => typed.trim() && add(typed)}
                    className="h-9 min-w-32 flex-1 bg-transparent px-2 text-base font-medium text-ink outline-none placeholder:text-ink-soft/55"
                />
                {typed.trim() && (
                    <Button
                        variant="ghost"
                        className="h-9 px-3 text-sm tracking-normal"
                        onPointerDown={(event) => event.preventDefault()}
                        onClick={() => add(typed)}
                    >
                        {t("interview.add")}
                    </Button>
                )}
            </div>
            <Suggestions items={left} onPick={(item) => add(item)} />
        </div>
    );
}

/** Things the agent thinks may belong in the answer; pressing one adds it. */
export function Suggestions({ items, onPick }: { items: string[]; onPick: (item: string) => void }) {
    const { t } = useTranslation();
    if (!items.length) return null;
    return (
        <ul aria-label={t("interview.suggestions")} className="flex flex-wrap gap-2">
            {items.map((item) => (
                <li key={item}>
                    <Button
                        variant="outline"
                        onClick={() => onPick(item)}
                        className="h-9 gap-1.5 bg-surface ps-2.5 pe-3.5 text-sm tracking-normal"
                    >
                        <Icon name="add" className="text-muted" />
                        {item}
                    </Button>
                </li>
            ))}
        </ul>
    );
}
