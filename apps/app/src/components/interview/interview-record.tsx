import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@ouvrage/ui/cn";
import { FoldedAnswer } from "./folded-answer";
import { InterviewPanel } from "./interview-panel";
import type { InterviewView } from "./interview-view";
import {
    AnswerBar,
    AnswerForm,
    NoQuestion,
    QuestionBlock,
    Returned,
    riseClass,
    Thinking,
} from "./question-parts";
import { useFollow, type Answering } from "./use-answering";

const blockClass = "px-7 pt-7 pb-8";
/** The questions have the page to themselves until the panel joins them. */
const aloneClass = "mx-auto w-full max-w-174";

/**
 * Centred on what was said: every answer folds into a line of one growing column, with the next question under
 * them. An answer is corrected where it stands, counts as it is changed, and holds the question back until it is closed.
 */
export function InterviewRecord({
    answering,
    view,
    onViewChange,
}: {
    answering: Answering;
    view: InterviewView;
    onViewChange: (view: InterviewView) => void;
}) {
    const { t } = useTranslation();
    const scroller = useRef<HTMLDivElement>(null);
    const { interview, lines, open, asked, thinking, waiting, unsettled, arrivedWith, shown, reopen } =
        answering;
    useFollow(scroller, shown);
    const column = interview.kind ? undefined : aloneClass;
    return (
        <>
            <AnswerForm answering={answering} className={cn(interview.kind && view.panel && "max-lg:hidden")}>
                <div
                    ref={scroller}
                    tabIndex={-1}
                    className="relative min-h-0 flex-1 overflow-y-auto outline-none"
                >
                    {lines.length > 0 && (
                        <ol aria-label={t("interview.record")} className={column}>
                            {lines.map((step, index) => {
                                const { id } = step.question;
                                return (
                                    <li
                                        key={id}
                                        className={cn(
                                            "border-b border-table-line",
                                            index >= arrivedWith && riseClass,
                                        )}
                                    >
                                        {open?.question.id === id ? (
                                            <div
                                                data-current=""
                                                tabIndex={-1}
                                                className="bg-raised outline-none"
                                            >
                                                <QuestionBlock answering={answering} className={blockClass} />
                                            </div>
                                        ) : (
                                            <FoldedAnswer
                                                step={step}
                                                disabled={waiting}
                                                onOpen={() => reopen(id)}
                                                className="px-7"
                                            />
                                        )}
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                    {open && interview.question && !unsettled && (
                        <p
                            className={cn(
                                "px-7 py-5 font-display text-[15px] font-medium text-muted",
                                column,
                            )}
                        >
                            {t("interview.then", { prompt: interview.question.prompt })}
                        </p>
                    )}
                    {thinking && (
                        <div data-current="" tabIndex={-1} className="outline-none">
                            <Thinking answering={answering} className={cn(blockClass, column)} />
                        </div>
                    )}
                    {!thinking && !open && (
                        <div
                            key={shown}
                            data-current=""
                            tabIndex={-1}
                            className={cn("outline-none", riseClass, column)}
                        >
                            <Returned answering={answering} className="mx-7 mt-6 max-w-160" />
                            {asked ? (
                                <QuestionBlock answering={answering} className={blockClass} />
                            ) : (
                                <NoQuestion answering={answering} className={blockClass} />
                            )}
                        </div>
                    )}
                </div>
                <div className="shrink-0 border-t border-table-line">
                    <AnswerBar answering={answering} className={cn("px-7 py-4", column)} />
                </div>
            </AnswerForm>
            {interview.kind && (
                <InterviewPanel
                    interview={interview}
                    panel={view.panel}
                    onPanelChange={(panel) => onViewChange({ ...view, panel })}
                    onOpen={(edit) => onViewChange({ edit })}
                    className={cn(
                        "max-lg:flex-1 lg:w-[clamp(24rem,40%,32rem)] lg:flex-none lg:border-s lg:border-table-line",
                        !view.panel && "max-lg:hidden",
                    )}
                />
            )}
        </>
    );
}
