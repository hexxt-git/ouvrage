import { useTranslation } from "react-i18next";
import type { InterviewStep } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { AvatarStack, Badge } from "@ouvrage/ui/table";
import { namesOf } from "@/libs/names";
import { AnswerText } from "./answer-text";

/** A question and its answer on one line; pressing it opens the answer again. */
export function FoldedAnswer({
    step: { question, status, answer, assignees, source, declined },
    disabled,
    onOpen,
    className,
}: {
    step: InterviewStep;
    disabled: boolean;
    onOpen: () => void;
    className?: string;
}) {
    const { t, i18n } = useTranslation();
    return (
        <div className="@container">
            <BaseButton
                focusableWhenDisabled
                disabled={disabled}
                onClick={onOpen}
                className={cn(
                    "group/line grid w-full cursor-pointer gap-x-6 gap-y-0.5 py-2 text-start font-display transition-colors outline-none hover:bg-hover",
                    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-disabled:cursor-default data-disabled:hover:bg-transparent",
                    "@xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
                    className,
                )}
            >
                <span className="text-sm leading-5.5 font-medium text-pretty text-muted">
                    {question.prompt}
                </span>
                <span className="flex min-w-0 items-start gap-3">
                    <span className="flex min-w-0 flex-1 flex-col text-[15px] leading-5.5 font-semibold text-ink">
                        {status === "answered" && answer && (
                            <span className="line-clamp-2">
                                <AnswerText input={question.input} answer={answer} />
                            </span>
                        )}
                        {status === "skipped" && (
                            <span className="font-medium text-muted">
                                {declined?.length
                                    ? t("interview.declined", {
                                          name: namesOf(declined, i18n.resolvedLanguage),
                                      })
                                    : t("interview.skipped")}
                            </span>
                        )}
                        {status === "assigned" && (
                            <span className="flex items-center gap-2.5">
                                <AvatarStack people={assignees} className="-my-1 shrink-0" />
                                <span className="truncate">{namesOf(assignees, i18n.resolvedLanguage)}</span>
                                <Badge tone="waiting" className="-my-1">
                                    {t("interview.waiting")}
                                </Badge>
                            </span>
                        )}
                        {status === "answered" && (source || assignees.length > 0) && (
                            <span className="truncate text-sm font-medium text-muted">
                                {t("interview.from", { name: source ?? assignees[0]!.name })}
                            </span>
                        )}
                    </span>
                    <Icon
                        name="pencil"
                        className="mt-0.5 text-muted opacity-0 transition-opacity group-hover/line:opacity-100 group-focus-visible/line:opacity-100 group-data-disabled/line:opacity-0 pointer-coarse:opacity-100"
                    />
                    <span className="sr-only">{t("interview.edit")}</span>
                </span>
            </BaseButton>
        </div>
    );
}
