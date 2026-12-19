import {
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type RefObject,
} from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Button } from "@ouvrage/ui/button";
import { Icon } from "@ouvrage/ui/icon";
import { IconButton } from "@ouvrage/ui/icon-button";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { CategoryMark } from "./category-mark";
import { DiffBlocks } from "./diff-view";
import { issueKeys, OtherSide } from "./open-issue";
import {
    acceptIssue,
    gapHost,
    hostsOf,
    hoverIssue,
    openIssue,
    piecesOf,
    stepIssue,
    useReview,
    type OpenIssue,
} from "./review";
import type { Desk } from "./use-desk";

/** What is missing from a section, said where it should be: there are no words to underline. */
export function Gaps({ editor }: { editor: Editor }) {
    const { t } = useTranslation();
    const { open, active, hovered } = useReview(editor);
    const store = hostsOf(editor);
    const hosts = useSyncExternalStore(store.subscribe, store.read);
    return open.map(({ id, category, summary }) => {
        const host = hosts.get(gapHost(id));
        return (
            host &&
            createPortal(
                <BaseButton
                    aria-expanded={id === active}
                    onClick={() => openIssue(editor, id === active ? null : id)}
                    onPointerEnter={() => hoverIssue(editor, id)}
                    onPointerLeave={() => hoverIssue(editor, null)}
                    className="cursor-pointer rounded-sm text-start text-muted outline-none transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-ring aria-expanded:text-ink"
                >
                    <span
                        className={`issue issue-${category}`}
                        data-active={id === active ? "" : undefined}
                        data-hovered={id === hovered ? "" : undefined}
                    >
                        {t("editor.missingHere", {
                            category: t(`editor.categories.${category}`),
                            summary,
                            interpolation: { escapeValue: false },
                        })}
                    </span>
                </BaseButton>,
                host,
                gapHost(id),
            )
        );
    });
}

const WIDTH = 540;
const EDGE = 16;

/** The open issue under its passage: why it is one, its fix, and what to do about it. */
export function IssueCard({ desk, column }: { desk: Desk; column: RefObject<HTMLElement | null> }) {
    const { editor } = desk;
    const { active, open } = useReview(editor);
    const at = open.findIndex(({ id }) => id === active);
    const issue = open[at];
    return issue && <OpenCard desk={desk} column={column} issue={issue} at={at} count={open.length} />;
}

function OpenCard({
    desk: { editor, editable, document, dismiss, askIssue, answering },
    column,
    issue,
    at,
    count,
}: {
    desk: Desk;
    column: RefObject<HTMLElement | null>;
    issue: OpenIssue;
    at: number;
    count: number;
}) {
    const { t } = useTranslation();
    const { reveal, inText, decorations } = useReview(editor);
    const card = useRef<HTMLDivElement>(null);
    const [place, setPlace] = useState({ top: 0, left: 0, width: WIDTH });
    const { id, category, summary, section, explanation, against, quote, suggestion } = issue;

    const measure = useEffectEvent(() => {
        const pieces = piecesOf(editor, id);
        const [first, last] = [pieces[0], pieces.at(-1)];
        if (!first || !last || !column.current) return;
        const around = column.current.getBoundingClientRect();
        const width = Math.min(WIDTH, around.width - EDGE * 2);
        const left = Math.min(
            first.getBoundingClientRect().left - around.left - EDGE,
            around.width - width - EDGE,
        );
        const next = {
            top: Math.round(last.getBoundingClientRect().bottom - around.top + 8),
            left: Math.round(Math.max(left, EDGE)),
            width,
        };
        setPlace((before) =>
            before.top === next.top && before.left === next.left && before.width === width ? before : next,
        );
    });
    useLayoutEffect(() => measure(), [id, decorations]);
    useEffect(() => {
        const observer = new ResizeObserver(() => measure());
        observer.observe(column.current!);
        return () => observer.disconnect();
    }, [column]);
    useEffect(() => {
        if (!inText) card.current!.querySelector<HTMLElement>("[data-main]")?.focus({ preventScroll: true });
        else card.current!.scrollIntoView({ block: "nearest" });
    }, [id, reveal, inText]);

    return (
        <div
            ref={card}
            role="group"
            aria-label={summary}
            onKeyDown={issueKeys(editor, issue, dismiss)}
            style={place}
            className="absolute z-5 scroll-mb-6 rounded-card border border-edge bg-surface shadow-float px-4 pt-2 pb-3 font-display"
        >
            <div className="-me-2 flex items-center gap-2 text-[13px] font-medium text-muted">
                <CategoryMark category={category} />
                <span className="min-w-0 truncate">
                    {t(`editor.categories.${category}`)} · {section}
                </span>
                <span className="ms-auto shrink-0 ps-2 tabular-nums">
                    {t("editor.issueOf", { current: at + 1, count })}
                </span>
                <span className="flex shrink-0">
                    <IconButton
                        icon="arrow-up"
                        side="top"
                        label={t("editor.previousIssue")}
                        shortcut="Alt ↑"
                        className="size-8"
                        onClick={() => stepIssue(editor, -1)}
                    />
                    <IconButton
                        icon="arrow-up"
                        side="top"
                        iconClassName="rotate-180"
                        label={t("editor.nextIssue")}
                        shortcut="Alt ↓"
                        className="size-8"
                        onClick={() => stepIssue(editor, 1)}
                    />
                    <IconButton
                        icon="add"
                        side="top"
                        iconClassName="rotate-45"
                        label={t("common.close")}
                        className="size-8"
                        onClick={() => openIssue(editor, null)}
                    />
                </span>
            </div>
            <h3 className="text-base leading-5.5 font-bold text-pretty text-ink">{summary}</h3>
            <RichTextView
                markdown={explanation}
                className="mt-1 mb-3 text-[15px] leading-5.5 text-pretty text-ink-soft"
            />
            <div className="relative flex max-h-80 flex-col gap-3 overflow-y-auto font-sans">
                {against && <OtherSide against={against} project={document.project.id} />}
                {suggestion !== null && <DiffBlocks before={quote ?? ""} after={suggestion} />}
            </div>
            <div className="mt-3 flex items-center gap-1.5">
                <Button
                    variant="ghost"
                    disabled={answering !== null && !answering.failed}
                    className="-ms-2 me-auto h-8.5 gap-2 px-2.5 text-sm tracking-normal"
                    onClick={() => askIssue(issue)}
                >
                    <Icon name="chat" className="size-4.5" />
                    {t("editor.askAboutIssue")}
                </Button>
                {editable && (
                    <>
                        <Button
                            variant="outline"
                            data-main={suggestion === null ? "" : undefined}
                            className="h-8.5 px-3 text-sm tracking-normal"
                            onClick={() => dismiss(id)}
                        >
                            {t("editor.dismiss")}
                        </Button>
                        {suggestion !== null && (
                            <Button
                                data-main=""
                                className="h-8.5 px-3.5 text-sm tracking-normal"
                                onClick={() => acceptIssue(editor, id)}
                            >
                                {t("editor.accept")}
                            </Button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
