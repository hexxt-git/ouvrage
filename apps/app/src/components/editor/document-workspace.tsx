import { useEffect, useEffectEvent, useRef } from "react";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { IconButton } from "@ouvrage/ui/icon-button";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ouvrage/ui/tabs";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { AssistantPanel } from "./assistant-panel";
import { CategoryMark } from "./category-mark";
import { ChangesBar, IssuePreview } from "./changes";
import { DocumentColumn } from "./document-column";
import { usePanels, type Panel } from "./document-view";
import { FindBar } from "./find-bar";
import { OtherSide } from "./open-issue";
import { Outline } from "./outline";
import { hoverIssue, openIssue, useReview, type OpenIssue } from "./review";
import type { Desk } from "./use-desk";

/** The text between the outline, which says where work is left, and the issues and the assistant in tabs. */
export function DocumentWorkspace({ desk }: { desk: Desk }) {
    const { t } = useTranslation();
    const scroller = useRef<HTMLDivElement>(null);
    const panels = usePanels();
    const { editor } = desk;
    const { open, active } = useReview(editor);
    const { wide } = panels;

    const showIssues = useEffectEvent(() => panels.show("issues"));
    // An issue opened in the text has its reason on the other tab.
    useEffect(() => {
        if (active) showIssues();
    }, [active]);

    return (
        <div className="relative flex min-h-0 flex-1">
            <Outline editor={editor} scroller={scroller} />
            <div className="relative flex min-w-0 flex-1">
                <div ref={scroller} className="@container-[size] relative min-w-0 flex-1 overflow-y-auto">
                    <DocumentColumn
                        desk={desk}
                        scroller={scroller}
                        onAsk={() => {
                            panels.show("assistant");
                            desk.askAbout();
                        }}
                        onDraw={() => {
                            panels.show("assistant");
                            desk.askAbout(true);
                        }}
                    />
                    <IssuePreview editor={editor} onDismiss={desk.dismiss} />
                </div>
                <FindBar editor={editor} scroller={scroller} />
                <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center">
                    <ChangesBar editor={editor} onSettle={desk.settleEdits} />
                </div>
            </div>
            {!wide && (
                <div className="flex w-12 shrink-0 flex-col items-center gap-1 border-s border-table-line pt-2.5">
                    <IconButton
                        icon="document-inspect"
                        iconClassName="size-5"
                        side="left"
                        label={t("editor.unfoldIssues")}
                        onClick={() => panels.show("issues")}
                    />
                    <IconButton
                        icon="chat"
                        iconClassName="size-5"
                        side="left"
                        label={t("editor.unfoldAssistant")}
                        onClick={() => panels.show("assistant")}
                    />
                </div>
            )}
            {(wide || panels.covering) && (
                <Tabs
                    value={panels.shown}
                    onValueChange={(value) => panels.show(value as Panel)}
                    className={cn(
                        "flex w-86 shrink-0 flex-col border-s border-table-line bg-surface",
                        !wide && "absolute inset-y-0 end-0 z-20",
                    )}
                >
                    <TabsList
                        aria-label={t("editor.sides")}
                        className="h-11.5 pe-4"
                        end={
                            !wide && (
                                <BaseButton
                                    aria-label={t("common.close")}
                                    onClick={panels.close}
                                    className="flex size-8 cursor-pointer items-center justify-center rounded-button text-ink-soft outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                    <Icon name="add" className="rotate-45" />
                                </BaseButton>
                            )
                        }
                    >
                        <TabsTab value="issues" className="px-4">
                            {t("editor.issuesTab")}{" "}
                            <span className="ms-1 text-[13px] tabular-nums">{open.length}</span>
                        </TabsTab>
                        <TabsTab value="assistant" className="px-4">
                            {t("editor.assistant")}
                        </TabsTab>
                    </TabsList>
                    <TabsPanel value="issues" className="flex min-h-0 flex-1 flex-col">
                        <IssueList desk={desk} />
                    </TabsPanel>
                    <TabsPanel value="assistant" className="flex min-h-0 flex-1 flex-col">
                        <AssistantPanel desk={desk} />
                    </TabsPanel>
                </Tabs>
            )}
        </div>
    );
}

/** The issues in the order of the text; the open one gives its reason, and its fix is in the text. */
function IssueList({ desk: { editor, document, editable, bringBack, checking, check } }: { desk: Desk }) {
    const { t } = useTranslation();
    const { open, issues, places, active, hovered } = useReview(editor);
    const list = useRef<HTMLUListElement>(null);
    const dismissed = issues.filter(({ id, dismissed }) => dismissed && places[id]).map(({ id }) => id);
    useEffect(() => {
        list.current?.querySelector("[data-open]")?.scrollIntoView({ block: "nearest" });
    }, [active]);
    return (
        <>
            {open.length > 0 ? (
                <ul ref={list} className="relative min-h-0 flex-1 overflow-y-auto font-display">
                    {open.map((issue) => (
                        <IssueRow
                            key={issue.id}
                            editor={editor}
                            issue={issue}
                            project={document.project.id}
                            active={issue.id === active}
                            hovered={issue.id === hovered}
                        />
                    ))}
                </ul>
            ) : (
                <p className="flex-1 px-5 py-5 font-display text-subtitle font-medium text-muted">
                    {t("editor.nothingLeft")}
                </p>
            )}
            {document.review && (
                <div className="flex shrink-0 items-center justify-between gap-3 border-t border-table-line py-2 ps-5 pe-3 font-display">
                    <p role="status" className="text-[13px] leading-4.5 font-medium text-pretty text-muted">
                        {t(`editor.review.${checking ? "reading" : document.review}`)}
                    </p>
                    <Button
                        variant="outline"
                        disabled={checking}
                        onClick={() => void check()}
                        className="h-8.5 shrink-0 px-3 text-[13px] tracking-normal"
                    >
                        {t("editor.review.check")}
                    </Button>
                </div>
            )}
            {dismissed.length > 0 && editable && (
                <div className="flex shrink-0 items-center justify-between border-t border-table-line px-5 py-3 font-display text-sm font-medium text-muted">
                    {t("editor.dismissed", { count: dismissed.length })}
                    <BaseButton
                        onClick={() => bringBack(dismissed)}
                        className="cursor-pointer rounded-sm font-semibold text-ink-soft underline-offset-4 outline-none hover:text-ink hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {t("editor.bringBack")}
                    </BaseButton>
                </div>
            )}
        </>
    );
}

function IssueRow({
    editor,
    issue,
    project,
    active,
    hovered,
}: {
    editor: Editor;
    issue: OpenIssue;
    project: string;
    active: boolean;
    hovered: boolean;
}) {
    const { t } = useTranslation();
    const { id, category, summary, section, explanation, against } = issue;
    return (
        <li
            data-open={active || undefined}
            onPointerEnter={() => hoverIssue(editor, id)}
            onPointerLeave={() => hoverIssue(editor, null)}
            className={cn("border-b border-table-line transition-colors", (hovered || active) && "bg-raised")}
        >
            <BaseButton
                aria-expanded={active}
                onClick={() => openIssue(editor, active ? null : id)}
                className="flex w-full cursor-pointer flex-col gap-1 px-5 py-3.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
                <span className="flex w-full items-center gap-2 text-[13px] leading-4.5 font-medium text-muted">
                    <CategoryMark category={category} />
                    {t(`editor.categories.${category}`)}
                    <span className="ms-auto min-w-0 truncate ps-3">{section}</span>
                </span>
                <span className="text-[15px] leading-5 font-semibold text-pretty text-ink">{summary}</span>
            </BaseButton>
            {active && (
                <div className="flex flex-col gap-3 px-5 pb-4">
                    <RichTextView
                        markdown={explanation}
                        className="-mt-2 text-sm leading-5 text-pretty text-ink-soft"
                    />
                    {against && <OtherSide against={against} project={project} />}
                </div>
            )}
        </li>
    );
}
