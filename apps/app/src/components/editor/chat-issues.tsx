import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ouvrage/ui/collapsible";
import { CategoryMark } from "./category-mark";
import { useChatList } from "./document-view";
import { goToChange, hoverIssue, openIssue, proposedIn, useReview } from "./review";
import type { Desk } from "./use-desk";

type Props = { desk: Desk; /** An issue was opened in the text. */ onOpen?: () => void };

const rowClass =
    "flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-button px-2 text-start text-sm outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current]:bg-hover";

/** What is left to settle and how far the review is, over where one writes. It stays open until it is folded. */
export function ChatIssues({ desk, onOpen }: Props) {
    const { t } = useTranslation();
    const { document, checking, check, issuesOpen } = desk;
    const [list, setList] = useChatList();
    const dismissed = useDismissed(desk);
    const listed = issuesOpen > 0 || dismissed.length > 0;
    if (!listed && !document.review) return null;
    return (
        <Collapsible
            open={list === "issues" && listed}
            onOpenChange={(next) => setList(next ? "issues" : null)}
            disabled={!listed}
            role="region"
            aria-label={t("editor.issuesTab")}
            className="border-b border-table-line"
        >
            <div className="flex h-10.5 items-center gap-1 pe-1.5">
                <CollapsibleTrigger className="h-full shrink-0 rounded-none rounded-ss-card ps-3.5 pe-2.5 font-semibold text-ink tabular-nums focus-visible:ring-inset">
                    {t("editor.issues", { count: issuesOpen })}
                </CollapsibleTrigger>
                {document.review && (
                    <>
                        {/* Seen only while something is going on: otherwise the button says enough. */}
                        <p
                            role="status"
                            className={cn(
                                "min-w-0 truncate font-display text-[13px] font-medium text-muted",
                                !checking && "sr-only",
                            )}
                        >
                            {t(`editor.review.${checking ? "reading" : document.review}`)}
                        </p>
                        <Button
                            variant="ghost"
                            disabled={checking}
                            focusableWhenDisabled
                            title={t(`editor.review.${checking ? "reading" : document.review}`)}
                            onClick={() => void check()}
                            className="ms-auto h-8 shrink-0 px-2.5 text-[13px] tracking-normal"
                        >
                            {t("editor.review.check")}
                        </Button>
                    </>
                )}
            </div>
            <CollapsiblePanel>
                <List desk={desk} onOpen={onOpen} dismissed={dismissed} />
            </CollapsiblePanel>
        </Collapsible>
    );
}

/** In the order of the text, a line each. One opens in the text, where it is settled. */
function List({ desk: { editor, bringBack }, onOpen, dismissed }: Props & { dismissed: string[] }) {
    const { t } = useTranslation();
    const review = useReview(editor);
    const { open, active, current, hovered } = review;
    const proposed = new Map(proposedIn(review).map((item) => [item.issue.id, item]));
    const list = useRef<HTMLUListElement>(null);
    useEffect(() => {
        list.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
    }, [active]);
    return (
        <ul
            ref={list}
            className="relative max-h-[min(11rem,30vh)] overflow-y-auto px-1.5 pb-1.5 font-display"
        >
            {[...proposed.values()].map(({ issue: { id, category, summary }, change }) => (
                <li key={id}>
                    <BaseButton
                        aria-current={(change === current && !active) || undefined}
                        title={summary}
                        onClick={() => {
                            goToChange(editor, change);
                            onOpen?.();
                        }}
                        className={rowClass}
                    >
                        <CategoryMark category={category} />
                        <span className="min-w-0 flex-1 truncate font-medium text-ink-soft">{summary}</span>
                        <span className="sr-only">{t(`editor.categories.${category}`)}</span>
                        <span className="shrink-0 text-[13px] font-medium text-added-mark">
                            {t("editor.fixProposed")}
                        </span>
                    </BaseButton>
                </li>
            ))}
            {open.map(({ id, category, summary, section }) => (
                <li key={id}>
                    <BaseButton
                        aria-current={id === active || undefined}
                        title={summary}
                        onPointerEnter={() => hoverIssue(editor, id)}
                        onPointerLeave={() => hoverIssue(editor, null)}
                        onClick={() => {
                            openIssue(editor, id);
                            onOpen?.();
                        }}
                        className={cn(rowClass, id === hovered && "bg-hover")}
                    >
                        <CategoryMark category={category} />
                        <span className="min-w-0 flex-1 truncate font-medium text-ink">{summary}</span>
                        <span className="max-w-[40%] shrink-0 truncate text-[13px] font-medium text-muted">
                            <span className="sr-only">
                                {t(`editor.categories.${category}`)} · {section}
                            </span>
                            <span aria-hidden="true">{section}</span>
                        </span>
                    </BaseButton>
                </li>
            ))}
            {dismissed.length > 0 && (
                <li className="flex min-h-10 items-center justify-between ps-3.5 pe-1.5 text-[13px] font-medium text-muted">
                    {t("editor.dismissed", { count: dismissed.length })}
                    <Button
                        variant="ghost"
                        className="h-8 px-2.5 text-[13px] tracking-normal"
                        onClick={() => bringBack(dismissed)}
                    >
                        {t("editor.bringBack")}
                    </Button>
                </li>
            )}
        </ul>
    );
}

/** Those whose passage is still there and that can be brought back. */
function useDismissed({ editor, editable }: Desk) {
    const { issues, places } = useReview(editor);
    return editable ? issues.filter(({ id, dismissed }) => dismissed && places[id]).map(({ id }) => id) : [];
}
