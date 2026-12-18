import { useTranslation } from "react-i18next";
import type { AnswerValues } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { SegmentedControl, SegmentedControlItem } from "@ouvrage/ui/segmented-control";
import { RichText } from "@/components/common/rich-text/rich-text";
import { RichTextLine } from "@/components/common/rich-text/rich-text-view";
import type { InputProps } from "./input-props";

type Verdict = AnswerValues["proposals"][number]["verdict"];
const VERDICTS: Verdict[] = ["keep", "change", "drop"];

/** Statements the agent would write by itself. Each stays, is reworded in place, or goes. */
export function ProposalsInput({ input, value, onChange, labelledBy }: InputProps<"proposals">) {
    const { t } = useTranslation();
    return (
        <ul aria-labelledby={labelledBy} className="flex flex-col font-display">
            {value.map((item) => {
                const written = input.items.find(({ id }) => id === item.id)?.text ?? item.text;
                const set = (patch: Partial<typeof item>) =>
                    onChange(value.map((other) => (other.id === item.id ? { ...other, ...patch } : other)));
                return (
                    <li
                        key={item.id}
                        className="flex min-h-15 flex-col gap-x-5 gap-y-2 border-t border-table-line py-2.5 last:border-b @lg:flex-row @lg:items-center"
                    >
                        {item.verdict === "change" ? (
                            <RichText
                                single
                                onEnter={() => {}}
                                autoFocus
                                aria-label={t("interview.proposals.reword", { text: written })}
                                value={item.text}
                                onValueChange={(text) => set({ text })}
                                className="min-w-0 flex-1 px-3 py-2 text-[15px] leading-5.5"
                            />
                        ) : (
                            <p
                                className={cn(
                                    "flex-1 text-[15px] leading-5.5 font-medium text-pretty text-ink",
                                    item.verdict === "drop" && "text-muted line-through",
                                )}
                            >
                                <RichTextLine markdown={item.text} />
                            </p>
                        )}
                        <SegmentedControl
                            aria-label={written}
                            value={item.verdict}
                            onValueChange={(verdict) =>
                                set({
                                    verdict: verdict as Verdict,
                                    ...(verdict !== "change" && { text: written }),
                                })
                            }
                            className="shrink-0 self-start @lg:self-center"
                        >
                            {VERDICTS.map((verdict) => (
                                <SegmentedControlItem
                                    key={verdict}
                                    value={verdict}
                                    className="h-8 w-auto px-3 text-sm tracking-normal"
                                >
                                    {t(`interview.proposals.${verdict}`)}
                                </SegmentedControlItem>
                            ))}
                        </SegmentedControl>
                    </li>
                );
            })}
        </ul>
    );
}
