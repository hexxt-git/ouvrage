import { useTranslation } from "react-i18next";
import type { InterviewStep, Remark } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Button } from "@ouvrage/ui/button";
import { LookUps } from "@/components/common/look-ups";
import { Musing } from "@/components/common/musing";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { ChangeInstead } from "./question-parts";

const Bubble = ({ text }: { text: string }) => (
    <div className="max-w-[84%] self-end rounded-[18px] rounded-ee-[5px] bg-graphite px-4 py-2.5 text-surface">
        <RichTextView
            markdown={text}
            className="font-display text-sm leading-5 font-medium [&_.tag]:bg-current/15 [&_.tag]:text-inherit [&_a]:text-inherit"
        />
    </div>
);

const blockClass = "flex flex-col gap-3 px-7 py-5 font-display";

/** Something said beside the questions, and what came of it. */
export function Said({
    remark: { text, status, reply, changed, lookUps = [], offer },
    steps,
    onOpen,
}: {
    remark: Remark;
    /** Those before it: what it changed in them is named here, the rest follows it. */
    steps: InterviewStep[];
    onOpen: (questionId: string) => void;
}) {
    const { t } = useTranslation();
    const corrected = steps.filter(({ question }) => changed.includes(question.id));
    return (
        <div data-said="" className={blockClass}>
            <Bubble text={text} />
            <LookUps steps={lookUps} />
            {status === "reading" ? (
                !lookUps.some(({ found }) => !found) && (
                    <Musing about="look" label={t("interview.say.reading")} />
                )
            ) : (
                <div className="max-w-[94%] self-start rounded-[18px] rounded-es-[5px] bg-hover px-4 py-2.5">
                    {status === "failed" ? (
                        <p className="font-sans text-[15px] leading-5.5 text-ink">
                            {t("interview.say.failed")}
                        </p>
                    ) : (
                        <RichTextView
                            markdown={reply}
                            className="text-[15px] leading-5.5 text-pretty text-ink"
                        />
                    )}
                    {corrected.map(({ question }) => (
                        <BaseButton
                            key={question.id}
                            onClick={() => onOpen(question.id)}
                            className="mt-1.5 block cursor-pointer rounded-sm text-start text-sm leading-5 font-semibold text-ink-soft underline decoration-fold underline-offset-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            {question.prompt}
                        </BaseButton>
                    ))}
                </div>
            )}
            {offer && <ChangeInstead offer={offer} />}
        </div>
    );
}

/** On its way to the server, or refused by it: the words stay until it has them. */
export function Saying({ text, failed, onRetry }: { text: string; failed: boolean; onRetry: () => void }) {
    const { t } = useTranslation();
    return (
        <div data-said="" className={blockClass}>
            <Bubble text={text} />
            {failed ? (
                <div className="flex items-center justify-between gap-3">
                    <p role="alert" className="text-sm font-medium text-danger">
                        {t("interview.say.unsent")}
                    </p>
                    <Button variant="outline" className="h-8 px-3 text-sm tracking-normal" onClick={onRetry}>
                        {t("interview.files.again")}
                    </Button>
                </div>
            ) : (
                <Musing about="look" label={t("interview.say.reading")} />
            )}
        </div>
    );
}
