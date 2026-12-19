import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { type DocumentQuestion, type Person } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ouvrage/ui/collapsible";
import { Icon } from "@ouvrage/ui/icon";
import { namesOf } from "@/libs/names";
import { useTRPC } from "@/trpc";
import { useChatList } from "./document-view";
import { QuestionReply } from "./question-reply";
import { useReview } from "./review";
import type { Desk } from "./use-desk";
import type { Questions } from "./use-questions";

export const quiet = "h-8 px-2.5 text-[13px] tracking-normal";

export type Asking = {
    questions: Questions;
    projectId: string;
    /** Those a question can be sent to. */
    people: Person[];
    /** Has the assistant put an answer in the text. */
    onWorkIn: (question: DocumentQuestion) => void;
    busy: boolean;
};

/** What is still to be found out for the document, over where one writes. */
export function ChatQuestions({ desk }: { desk: Desk }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const { open: issues } = useReview(desk.editor);
    const [list, setList] = useChatList();
    const { questions, opened } = desk.questions;
    if (!questions.length) return null;
    const me = queryClient.getQueryData(trpc.me.queryKey())?.email;
    const { document, answering } = desk;
    const props: Asking = {
        questions: desk.questions,
        projectId: document.project.id,
        people: document.people.filter(({ email }) => email !== me),
        onWorkIn: desk.workIn,
        busy: answering !== null && !answering.failed,
    };
    return (
        <Collapsible
            // Nothing else is there to settle: they show without being asked for.
            open={list === "questions" || (list === "issues" && !issues.length)}
            onOpenChange={(next) => setList(next ? "questions" : null)}
            role="region"
            aria-label={t("questions.title")}
            className="border-b border-table-line"
        >
            <CollapsibleTrigger className="h-10.5 w-full rounded-none rounded-t-card ps-3.5 pe-2.5 font-semibold text-ink tabular-nums focus-visible:ring-inset">
                {t("questions.count", { count: questions.length })}
            </CollapsibleTrigger>
            <CollapsiblePanel>
                <ul
                    className={cn(
                        "relative overflow-y-auto border-t border-table-line font-display",
                        opened ? "max-h-[min(30rem,50vh)]" : "max-h-[min(15rem,30vh)]",
                    )}
                >
                    {questions.map((item) => (
                        <Line key={item.question.id} item={item} {...props} />
                    ))}
                </ul>
            </CollapsiblePanel>
        </Collapsible>
    );
}

/** Those an answer added to the list; one that is still there opens. */
export function AskedQuestions({ prompts, questions }: { prompts: string[]; questions: Questions | null }) {
    const { t } = useTranslation();
    if (!prompts.length) return null;
    return (
        <ul
            aria-label={t("questions.asked", { count: prompts.length })}
            className="w-full overflow-hidden rounded-card border border-edge font-display"
        >
            {prompts.map((prompt) => {
                const own = questions?.questions.find(({ question }) => question.prompt === prompt);
                const shared = "flex w-full px-3.5 py-2.5 text-start text-sm leading-5 font-semibold";
                return (
                    <li key={prompt} className="border-b border-table-line last:border-b-0">
                        {own ? (
                            <BaseButton
                                onClick={() => questions!.open(own.question.id)}
                                className={cn(
                                    shared,
                                    "cursor-pointer text-ink outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                                )}
                            >
                                {prompt}
                            </BaseButton>
                        ) : (
                            <span className={cn(shared, "text-muted")}>{prompt}</span>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

function Line({ item, ...props }: { item: DocumentQuestion } & Asking) {
    const { t, i18n } = useTranslation();
    const { question, status, to, declined, answer } = item;
    const { opened, open, drop } = props.questions;
    const shown = opened === question.id;
    const names = (people: Person[]) => namesOf(people, i18n.resolvedLanguage);
    const note =
        status === "answered"
            ? to.length
                ? t("questions.answeredBy", { name: names(to), answer: answer?.text })
                : answer?.text
            : status === "waiting"
              ? t("interview.waitingFor", { name: names(to) })
              : declined.length
                ? t("interview.declined", { name: names(declined) })
                : question.help;
    return (
        <li className="border-b border-table-line last:border-b-0">
            <BaseButton
                aria-expanded={shown}
                onClick={() => open(shown ? null : question.id)}
                className="flex w-full cursor-pointer items-start gap-3 px-3.5 py-2.5 text-start outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm leading-5 font-semibold text-pretty text-ink">
                        {question.prompt}
                    </span>
                    {note && (
                        <span
                            className={cn(
                                "text-[13px] leading-4.5 font-medium text-muted",
                                !shown && "truncate",
                            )}
                        >
                            {note}
                        </span>
                    )}
                </span>
                <Icon
                    name="chevron-down"
                    className={cn(
                        "mt-0.5 size-4 text-muted transition-[rotate] duration-200 motion-reduce:transition-none",
                        shown && "rotate-180",
                    )}
                />
            </BaseButton>
            {shown && <QuestionReply item={item} {...props} />}
            {!shown && status === "answered" && (
                <div className="flex gap-1 px-1.5 pb-2">
                    <Button
                        variant="ghost"
                        className={cn(quiet, "text-ink")}
                        disabled={props.busy}
                        onClick={() => props.onWorkIn(item)}
                    >
                        {t("questions.workIn")}
                    </Button>
                    <Button
                        variant="ghost"
                        className={quiet}
                        aria-label={t("interview.remove", { name: question.prompt })}
                        onClick={() => drop(question.id)}
                    >
                        {t("questions.drop")}
                    </Button>
                </div>
            )}
        </li>
    );
}
