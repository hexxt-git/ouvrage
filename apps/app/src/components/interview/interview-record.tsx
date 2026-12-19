import { Fragment, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@ouvrage/ui/cn";
import { LookUps } from "@/components/common/look-ups";
import { Composer } from "@/components/editor/conversation";
import { toTop } from "@/libs/to-top";
import { FoldedAnswer } from "./folded-answer";
import { InterviewPanel } from "./interview-panel";
import type { InterviewView } from "./interview-view";
import { Opening } from "./opening";
import {
    AnswerBar,
    AnswerForm,
    ChangeInstead,
    NoQuestion,
    QuestionBlock,
    Returned,
    riseClass,
    Thinking,
} from "./question-parts";
import { Said, Saying } from "./remark";
import { useFollow, type Answering } from "./use-answering";

const blockClass = "px-page pt-7 pb-8";
/** The questions have the page to themselves until the panel joins them. */
const aloneClass = "mx-auto w-full max-w-174";

/**
 * Centred on what was said: every answer folds into a line of one growing column, with the next question under
 * them. An answer is corrected where it stands, counts as it is changed, and holds the question back until it is
 * closed. Under the question one can say anything else; it joins the column with what the agent made of it.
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
    const { interview, lines, open, asked, thinking, waiting, unsettled, arrivedWith, shown, reopen, moves } =
        answering;
    const { remarks } = interview;
    useFollow(scroller, shown);

    const said = remarks.length + (moves.saying ? 1 : 0);
    const before = useRef(said);
    useEffect(() => {
        if (said > before.current)
            toTop(scroller.current!, [...scroller.current!.querySelectorAll("[data-said]")].at(-1));
        before.current = said;
    }, [said]);

    const first = answering.opening && asked?.input.type === "longText" && !remarks.length;
    const alone = !lines.length && !said;
    const column = interview.kind ? undefined : aloneClass;
    const saidAfter = (count: number, last: boolean) =>
        remarks
            .filter(({ after }) => (last ? after >= count : after === count))
            .map((remark) => (
                <Said
                    key={remark.id}
                    remark={remark}
                    steps={interview.steps.slice(0, remark.after)}
                    onOpen={reopen}
                />
            ));
    return (
        <>
            <AnswerForm
                answering={answering}
                className={cn(interview.kind && view.panel && "max-lg:hidden")}
                after={
                    !answering.opening &&
                    !moves.finishing && (
                        <div className={cn("shrink-0 px-4 pb-4", column)}>
                            <Composer
                                draftKey={`say:${interview.id}`}
                                locked={false}
                                attachable={false}
                                subject={null}
                                busy={false}
                                placeholder={t("interview.say.placeholder")}
                                onClearSubject={() => {}}
                                onStop={() => {}}
                                onAsk={({ text }) => moves.say(text)}
                                className="rounded-card border border-edge bg-surface transition-colors has-[[role=textbox]:focus]:border-ring/50"
                            />
                        </div>
                    )
                }
            >
                <div
                    ref={scroller}
                    tabIndex={-1}
                    className="@container-[size] relative min-h-0 flex-1 overflow-y-auto outline-none"
                >
                    {lines.length > 0 && (
                        <ol aria-label={t("interview.record")} className={column}>
                            {lines.map((step, index) => {
                                const { id } = step.question;
                                return (
                                    <Fragment key={id}>
                                        {index > 0 &&
                                            saidAfter(index, false).map((remark) => (
                                                <li key={remark.key} className="border-b border-table-line">
                                                    {remark}
                                                </li>
                                            ))}
                                        <li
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
                                                    <QuestionBlock
                                                        answering={answering}
                                                        className={blockClass}
                                                    />
                                                </div>
                                            ) : (
                                                <FoldedAnswer
                                                    step={step}
                                                    disabled={waiting}
                                                    onOpen={() => reopen(id)}
                                                    className="px-page"
                                                />
                                            )}
                                        </li>
                                    </Fragment>
                                );
                            })}
                        </ol>
                    )}
                    {/* Once something was said, tall enough for it to stand at the top. */}
                    <div
                        className={cn(
                            said > 0 && "min-h-[100cqh]",
                            alone && "flex min-h-[100cqh] flex-col justify-center",
                        )}
                    >
                        <div className={column}>
                            {saidAfter(lines.length, true)}
                            {moves.saying && (
                                <Saying
                                    text={moves.saying.text}
                                    failed={moves.saying.failed}
                                    onRetry={() => moves.say(moves.saying!.text)}
                                />
                            )}
                        </div>
                        {open && interview.question && !unsettled && (
                            <p
                                className={cn(
                                    "px-page py-5 font-display text-[15px] font-medium text-muted",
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
                                <Returned answering={answering} className="mx-page mt-6 max-w-160" />
                                {!first && <LookUps steps={interview.lookUps} className="px-page pt-5" />}
                                {interview.offer && (
                                    <ChangeInstead
                                        offer={interview.offer}
                                        className="mx-page mt-4 max-w-160"
                                    />
                                )}
                                {first ? (
                                    <div className="px-page pt-8 pb-16">
                                        <Opening answering={answering} />
                                    </div>
                                ) : asked ? (
                                    <QuestionBlock answering={answering} className={blockClass} />
                                ) : (
                                    <NoQuestion answering={answering} className={blockClass} />
                                )}
                            </div>
                        )}
                    </div>
                </div>
                {!first && (
                    <div className="shrink-0 border-t border-table-line">
                        <AnswerBar answering={answering} className={cn("px-page py-3", column)} />
                    </div>
                )}
            </AnswerForm>
            {interview.kind && (
                <InterviewPanel
                    interview={interview}
                    panel={view.panel}
                    onPanelChange={(panel) => onViewChange({ ...view, panel })}
                    onOpen={(edit) => onViewChange({ edit })}
                    className={cn(
                        "max-lg:flex-1 lg:w-[54%] lg:flex-none lg:border-s lg:border-table-line",
                        !view.panel && "max-lg:hidden",
                    )}
                />
            )}
        </>
    );
}
