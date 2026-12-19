import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Fragment } from "@tiptap/pm/model";
import { DOMSerializer } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import type { EditState } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { CategoryName } from "./category-mark";
import { useChangeName } from "./change-name";
import {
    acceptChanges,
    hostsOf,
    proposedIn,
    rejectChanges,
    settleHost,
    stepChange,
    useEditable,
    useReview,
    type Change,
} from "./review";
import { settleButton, SettleLine, Steps } from "./settle-line";

export type Settle = (edits: string[], state: EditState) => void;

/**
 * What is drawn in the text for the proposed changes, beside the words the plugin marks: the passages to add, and
 * under the current change the buttons that settle it.
 */
export function Changes({ editor, onSettle }: { editor: Editor; onSettle: Settle }) {
    const { changes, current } = useReview(editor);
    const store = hostsOf(editor);
    const hosts = useSyncExternalStore(store.subscribe, store.read);
    const now = changes.find(({ id }) => id === current);
    const under = now && hosts.get(settleHost(now.id));
    return (
        <>
            {changes.map(({ id, added, swaps }) => {
                const host = added && hosts.get(id);
                return (
                    host &&
                    createPortal(<AddedWording editor={editor} content={added} swaps={swaps} />, host, id)
                );
            })}
            {under &&
                createPortal(
                    <CurrentChange editor={editor} change={now} onSettle={onSettle} />,
                    under,
                    settleHost(now.id),
                )}
        </>
    );
}

/** Whole paragraphs or lists, drawn as the document draws them. `swaps`: they take the place of what is above. */
export function AddedWording({
    editor,
    content,
    swaps,
    className,
}: {
    editor: Editor;
    content: Fragment;
    swaps?: boolean;
    className?: string;
}) {
    const { t } = useTranslation();
    return (
        <div className={cn("change-new", !swaps && "change-alone", className)}>
            <span className="sr-only">{t("editor.newWording")}</span>
            <div
                ref={(element) => {
                    element?.replaceChildren(
                        DOMSerializer.fromSchema(editor.schema).serializeFragment(content),
                    );
                    for (const image of element?.querySelectorAll("img[alt]") ?? []) {
                        const caption = document.createElement("span");
                        caption.className = "image-caption";
                        caption.textContent = image.getAttribute("alt");
                        image.after(caption);
                    }
                }}
            />
        </div>
    );
}

function CurrentChange({ editor, change, onSettle }: { editor: Editor; change: Change; onSettle: Settle }) {
    const { t } = useTranslation();
    const review = useReview(editor);
    const { changes } = review;
    const settles = proposedIn(review).filter((item) => item.change === change.id);
    const editable = useEditable(editor);
    const count = changes.length;
    const name = useChangeName()(change.edits[0]!);
    return (
        <div role="group" aria-label={t("editor.changes", { count })}>
            <SettleLine
                about={
                    settles.length ? (
                        settles.map(({ issue: { id, category, summary } }) => (
                            <div key={id}>
                                <CategoryName category={category} />
                                <p className="font-semibold text-pretty text-ink">{summary}</p>
                            </div>
                        ))
                    ) : (
                        <p className="text-pretty">{name}</p>
                    )
                }
                actions={
                    <>
                        {count > 1 && (
                            <Steps
                                label={t("editor.changeOf", {
                                    current: changes.findIndex(({ id }) => id === change.id) + 1,
                                    count,
                                })}
                                previous={t("editor.previousChange")}
                                next={t("editor.nextChange")}
                                onStep={(step) => stepChange(editor, step)}
                            />
                        )}
                        {editable && (
                            <>
                                {count > 1 && (
                                    <Button
                                        variant="ghost"
                                        className={settleButton}
                                        onClick={() => onSettle(acceptChanges(editor, changes), "accepted")}
                                    >
                                        {t("editor.acceptAll")}
                                    </Button>
                                )}
                                <Button
                                    variant="outline"
                                    className={settleButton}
                                    onClick={() => onSettle(rejectChanges(editor, [change]), "rejected")}
                                >
                                    {t("editor.reject")}
                                </Button>
                                <Button
                                    className={settleButton}
                                    onClick={() => onSettle(acceptChanges(editor, [change]), "accepted")}
                                >
                                    {t("editor.accept")}
                                </Button>
                            </>
                        )}
                    </>
                }
            />
        </div>
    );
}
