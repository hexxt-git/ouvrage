import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import type { ReviewIssue } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Button } from "@ouvrage/ui/button";
import { Icon } from "@ouvrage/ui/icon";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { cn } from "@ouvrage/ui/cn";
import { CATEGORY_TEXT, CategoryName } from "./category-mark";
import { AddedWording } from "./changes";
import { DiffLine } from "./diff-view";
import { issueKeys } from "./open-issue";
import {
    acceptIssue,
    gapHost,
    hostsOf,
    hoverIssue,
    openIssue,
    settleHost,
    stepIssue,
    useReview,
    type OpenIssue,
} from "./review";
import { settleButton, SettleLine, Steps } from "./settle-line";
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

/** The open issue, under its passage: why it is one and what to do about it. Its fix is marked in the passage itself. */
export function SettleIssue({ desk }: { desk: Desk }) {
    const { editor } = desk;
    const { active, open } = useReview(editor);
    const store = hostsOf(editor);
    const hosts = useSyncExternalStore(store.subscribe, store.read);
    const at = open.findIndex(({ id }) => id === active);
    const issue = open[at];
    const host = issue && hosts.get(settleHost(issue.id));
    return (
        host &&
        createPortal(
            <OpenLine key={issue.id} desk={desk} issue={issue} at={at} count={open.length} />,
            host,
            settleHost(issue.id),
        )
    );
}

function OpenLine({
    desk: { editor, editable, document, dismiss, askIssue, answering },
    issue,
    at,
    count,
}: {
    desk: Desk;
    issue: OpenIssue;
    at: number;
    count: number;
}) {
    const { t } = useTranslation();
    const { reveal, inText, fix } = useReview(editor);
    const line = useRef<HTMLDivElement>(null);
    const { id, category, summary, explanation, against, quote, suggestion } = issue;

    useEffect(() => {
        if (inText) line.current!.scrollIntoView({ block: "nearest" });
        else line.current!.querySelector<HTMLElement>("[data-main]")?.focus({ preventScroll: true });
    }, [reveal, inText]);

    return (
        <div ref={line} role="group" aria-label={summary} onKeyDown={issueKeys(editor, issue, dismiss)}>
            {fix?.added && <AddedWording editor={editor} content={fix.added} className="mb-2" />}
            <SettleLine
                about={
                    <>
                        <CategoryName category={category} />
                        <p className={cn("font-semibold text-pretty", CATEGORY_TEXT[category])}>{summary}</p>
                        <RichTextView markdown={explanation} className="text-sm leading-5 text-pretty" />
                        {against && <OtherSide against={against} project={document.project.id} />}
                    </>
                }
                actions={
                    <>
                        {count > 1 && (
                            <Steps
                                label={t("editor.issueOf", { current: at + 1, count })}
                                previous={t("editor.previousIssue")}
                                next={t("editor.nextIssue")}
                                shortcuts
                                onStep={(step) => stepIssue(editor, step)}
                            />
                        )}
                        <Button
                            variant="ghost"
                            disabled={answering !== null && !answering.failed}
                            className={settleButton}
                            onClick={() => askIssue(issue)}
                        >
                            {t("editor.askAboutIssue")}
                        </Button>
                        {editable && (
                            <>
                                <Button
                                    variant="outline"
                                    data-main={suggestion === null ? "" : undefined}
                                    className={settleButton}
                                    onClick={() => dismiss(id)}
                                >
                                    {t("editor.dismiss")}
                                </Button>
                                {suggestion !== null && (
                                    <Button
                                        data-main=""
                                        className={settleButton}
                                        onClick={() => acceptIssue(editor, id)}
                                    >
                                        {t("editor.accept")}
                                    </Button>
                                )}
                            </>
                        )}
                    </>
                }
            >
                {/* Its line has proposed changes of its own, so the fix isn't marked there. */}
                {!fix && suggestion !== null && (
                    <div className="w-full font-sans text-[15px] leading-5.5 text-ink">
                        <DiffLine before={quote ?? ""} after={suggestion} />
                    </div>
                )}
            </SettleLine>
        </div>
    );
}

/** The passage it contradicts, named, and quoted once pressed; this document's own is open in the text. */
function OtherSide({
    against: { document, section, quote },
    project,
}: {
    against: NonNullable<ReviewIssue["against"]>;
    /** The project's id. */
    project: string;
}) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    return (
        <div className="flex flex-col items-start">
            <BaseButton
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="flex max-w-full cursor-pointer items-center gap-1.5 rounded-sm text-start font-semibold text-ink-soft outline-none transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
            >
                <Icon name="document-text" className="size-4 shrink-0" />
                <span className="truncate">
                    {document.title} · {section}
                </span>
                <Icon name="chevron-down" className={open ? "size-3 rotate-180" : "size-3"} />
            </BaseButton>
            {open && (
                <p className="pt-1 font-sans text-[15px] leading-5.5 text-ink">
                    <q>{quote}</q>{" "}
                    <Link
                        to="/projects/$id/documents/$documentId"
                        params={{ id: project, documentId: document.id }}
                        className="font-display text-sm font-semibold text-link underline-offset-3 hover:underline"
                    >
                        {t("editor.openOther")}
                    </Link>
                </p>
            )}
        </div>
    );
}
