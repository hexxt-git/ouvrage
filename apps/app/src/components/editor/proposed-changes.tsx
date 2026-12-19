import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import type { ProposedEdit } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { IconButton } from "@ouvrage/ui/icon-button";
import { useChangeName } from "./change-name";
import type { Settle } from "./changes";
import { RichTextLine, RichTextView } from "@/components/common/rich-text/rich-text-view";
import { acceptChanges, changesFor, goToChange, rejectChanges, useEditable, useReview } from "./review";

const IMAGE = /!\[[^\]]*\]\(/;
const smallButton = "h-8 px-3 text-sm tracking-normal";

/** The edits that came with an answer, a line each: what changes is shown in the text. */
export function ProposedChanges({
    editor,
    edits,
    onSettle,
}: {
    editor: Editor;
    edits: ProposedEdit[];
    onSettle: Settle;
}) {
    const { t } = useTranslation();
    const nameOf = useChangeName();
    const { changes } = useReview(editor);
    const editable = useEditable(editor);
    if (!edits.length) return null;
    const waiting = changesFor(
        changes,
        edits.map(({ id }) => id),
    );
    return (
        <div
            data-bubble=""
            role="group"
            aria-label={t("editor.inAnswer", { count: edits.length })}
            className="w-full rounded-[18px] bg-hover p-1.5"
        >
            <ul className="flex flex-col gap-1">
                {edits.map((edit) => {
                    const { id, after, state } = edit;
                    const change = waiting.find(({ edits }) => edits[0]!.id === id);
                    const name = nameOf(edit);
                    return (
                        <li key={id} className="overflow-hidden rounded-xl bg-surface">
                            <div className="flex min-h-9.5 items-center gap-0.5 ps-3 pe-1">
                                {change ? (
                                    <BaseButton
                                        onClick={() => goToChange(editor, changeOf(changes, id))}
                                        title={name}
                                        className="min-w-0 flex-1 cursor-pointer truncate rounded-sm py-1.5 text-start font-display text-sm font-semibold text-ink outline-none hover:text-link focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                        {name}
                                    </BaseButton>
                                ) : (
                                    <span className="min-w-0 flex-1 truncate font-display text-sm font-semibold text-muted">
                                        {name}
                                    </span>
                                )}
                                {change && editable ? (
                                    <>
                                        <IconButton
                                            icon="add"
                                            iconClassName="rotate-45"
                                            side="top"
                                            label={t("editor.rejectIn", { section: name })}
                                            className="size-8"
                                            onClick={() =>
                                                onSettle(rejectChanges(editor, [change]), "rejected")
                                            }
                                        />
                                        <IconButton
                                            icon="check"
                                            side="top"
                                            label={t("editor.acceptIn", { section: name })}
                                            className="size-8"
                                            onClick={() =>
                                                onSettle(acceptChanges(editor, [change]), "accepted")
                                            }
                                        />
                                    </>
                                ) : (
                                    <span
                                        className={cn(
                                            "shrink-0 pe-2 font-display text-[13px] font-medium",
                                            state === "accepted" ? "text-added-mark" : "text-muted",
                                        )}
                                    >
                                        {t(`editor.became.${state}`)}
                                    </span>
                                )}
                            </div>
                            {change &&
                                after &&
                                !edit.blocks &&
                                (edit.before || !/^#{1,6}\s/m.test(after)) &&
                                (IMAGE.test(after) ? (
                                    <div className="relative max-h-56 overflow-y-auto px-3 pb-3 font-sans text-sm">
                                        <RichTextView markdown={after} links={false} />
                                    </div>
                                ) : (
                                    <p className="-mt-1.5 truncate px-3 pb-2 font-sans text-sm text-muted">
                                        <RichTextLine markdown={after} />
                                    </p>
                                ))}
                        </li>
                    );
                })}
            </ul>
            {editable && waiting.length > 1 && (
                <div className="flex justify-end gap-1.5 pt-1.5">
                    <Button
                        variant="outline"
                        className={cn(smallButton, "bg-surface")}
                        onClick={() => onSettle(rejectChanges(editor, waiting), "rejected")}
                    >
                        {t("editor.rejectAll")}
                    </Button>
                    <Button
                        className={smallButton}
                        onClick={() => onSettle(acceptChanges(editor, waiting), "accepted")}
                    >
                        {t("editor.acceptAll")}
                    </Button>
                </div>
            )}
        </div>
    );
}

/** The change in the text that an edit is part of. */
const changeOf = (changes: ReturnType<typeof changesFor>, edit: string) =>
    changes.find(({ edits }) => edits.some(({ id }) => id === edit))!.id;
