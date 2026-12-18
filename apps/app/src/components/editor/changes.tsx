import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Fragment } from "@tiptap/pm/model";
import { DOMSerializer } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import type { EditState } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { IconButton } from "@ouvrage/ui/icon-button";
import { DiffText } from "./diff-text";
import { issueKeys } from "./open-issue";
import {
    acceptChanges,
    acceptIssue,
    hostsOf,
    rejectChanges,
    stepChange,
    useEditable,
    useReview,
    type Change,
} from "./review";

type Settle = (edits: string[], state: EditState) => void;

const smallButton = "h-8 px-3 text-sm tracking-normal";

/** The new wording of each proposed change, under the old one in the text, with the buttons to settle it. */
export function Changes({ editor, onSettle }: { editor: Editor; onSettle: Settle }) {
    const { changes, current } = useReview(editor);
    const store = hostsOf(editor);
    const hosts = useSyncExternalStore(store.subscribe, store.read);
    return changes.map((change) => {
        const host = hosts.get(change.id);
        return (
            host &&
            createPortal(
                <ChangeBody
                    editor={editor}
                    change={change}
                    current={change.id === current && changes.length > 1}
                    onSettle={onSettle}
                />,
                host,
                change.id,
            )
        );
    });
}

/** The open issue's fix, drawn in the text like any other change. */
export function IssuePreview({ editor, onDismiss }: { editor: Editor; onDismiss: (id: string) => void }) {
    const { t } = useTranslation();
    const { preview, active, open, reveal, inText } = useReview(editor);
    const editable = useEditable(editor);
    const store = hostsOf(editor);
    const host = useSyncExternalStore(store.subscribe, store.read).get(preview?.id ?? "");
    const issue = open.find(({ id }) => id === active);
    useEffect(() => {
        if (!host) return;
        if (!inText) host.querySelector<HTMLElement>("[data-main]")?.focus({ preventScroll: true });
        else host.firstElementChild?.scrollIntoView({ block: "nearest" });
    }, [host, reveal, inText]);
    if (!preview || !host || !issue) return null;
    return createPortal(
        <div onKeyDown={issueKeys(editor, issue, onDismiss)} className="scroll-mb-6">
            <NewWording editor={editor} change={preview} />
            {editable && (
                <div className="change-actions">
                    <Button
                        variant="outline"
                        className={cn(smallButton, "bg-surface")}
                        onClick={() => onDismiss(issue.id)}
                    >
                        {t("editor.dismiss")}
                    </Button>
                    <Button
                        data-main=""
                        className={smallButton}
                        onClick={() => acceptIssue(editor, issue.id)}
                    >
                        {t("editor.accept")}
                    </Button>
                </div>
            )}
        </div>,
        host,
        preview.id,
    );
}

function NewWording({ editor, change: { parts, added, swaps, tag } }: { editor: Editor; change: Change }) {
    const { t } = useTranslation();
    const Tag = tag as "p";
    if (!added && parts.every(({ type, text }) => type === "removed" || !text.trim())) return null;
    return (
        <div className={cn("change-new", added && !swaps && "change-alone")}>
            <span className="sr-only">{t("editor.newWording")}</span>
            {added ? (
                <AddedBlocks editor={editor} content={added} />
            ) : (
                <Tag>
                    <DiffText parts={parts} side="after" />
                </Tag>
            )}
        </div>
    );
}

function ChangeBody({
    editor,
    change,
    current,
    onSettle,
}: {
    editor: Editor;
    change: Change;
    current: boolean;
    onSettle: Settle;
}) {
    const { t } = useTranslation();
    const editable = useEditable(editor);
    const about = change.edits[0]!.section;
    return (
        <>
            <NewWording editor={editor} change={change} />
            {editable && (
                <div className={cn("change-actions", current && "change-actions-current")}>
                    <Button
                        variant="outline"
                        aria-label={t("editor.rejectIn", { section: about })}
                        className={cn(smallButton, "bg-surface")}
                        onClick={() => onSettle(rejectChanges(editor, [change]), "rejected")}
                    >
                        {t("editor.reject")}
                    </Button>
                    <Button
                        aria-label={t("editor.acceptIn", { section: about })}
                        className={smallButton}
                        onClick={() => onSettle(acceptChanges(editor, [change]), "accepted")}
                    >
                        {t("editor.accept")}
                    </Button>
                </div>
            )}
        </>
    );
}

/** Whole paragraphs or lists, drawn as the document draws them. */
function AddedBlocks({ editor, content }: { editor: Editor; content: Fragment }) {
    return (
        <div
            ref={(element) => {
                element?.replaceChildren(DOMSerializer.fromSchema(editor.schema).serializeFragment(content));
                for (const image of element?.querySelectorAll("img[alt]") ?? []) {
                    const caption = document.createElement("span");
                    caption.className = "image-caption";
                    caption.textContent = image.getAttribute("alt");
                    image.after(caption);
                }
            }}
        />
    );
}

/** Goes from change to change, and settles all of them at once, when there are several. */
export function ChangesBar({ editor, onSettle }: { editor: Editor; onSettle: Settle }) {
    const { t } = useTranslation();
    const { changes, current } = useReview(editor);
    if (changes.length < 2) return null;
    return (
        <div
            role="group"
            aria-label={t("editor.changes", { count: changes.length })}
            className="pointer-events-auto flex items-center gap-1 rounded-card border border-edge bg-surface p-1.5 font-display"
        >
            <IconButton
                icon="arrow-up"
                side="top"
                label={t("editor.previousChange")}
                className="size-8"
                onClick={() => stepChange(editor, -1)}
            />
            <span className="min-w-29 text-center text-sm font-semibold whitespace-nowrap text-ink tabular-nums">
                {t("editor.changeOf", {
                    current: changes.findIndex(({ id }) => id === current) + 1,
                    count: changes.length,
                })}
            </span>
            <IconButton
                icon="arrow-up"
                side="top"
                iconClassName="rotate-180"
                label={t("editor.nextChange")}
                className="size-8"
                onClick={() => stepChange(editor, 1)}
            />
            <span className="mx-1 flex-1 self-center border-s border-edge">&nbsp;</span>
            <Button
                variant="outline"
                className={smallButton}
                onClick={() => onSettle(rejectChanges(editor, changes), "rejected")}
            >
                {t("editor.rejectAll")}
            </Button>
            <Button
                className={smallButton}
                onClick={() => onSettle(acceptChanges(editor, changes), "accepted")}
            >
                {t("editor.acceptAll")}
            </Button>
        </div>
    );
}
