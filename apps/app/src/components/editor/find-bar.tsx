import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import { Button } from "@ouvrage/ui/button";
import { IconButton } from "@ouvrage/ui/icon-button";
import { Input } from "@ouvrage/ui/input";
import { toast } from "@ouvrage/ui/toast";
import { bringTo } from "./bring-to";
import { closeFind, openFind, replaceAllFound, replaceFound, searchFor, stepFind, useFind } from "./find";
import { unfoldAt } from "./folds";
import { useEditable } from "./review";

const fieldClass = "h-9 rounded-button px-3 text-sm tracking-normal";

/** Finds words in the document and, where it can be edited, puts others in their place. */
export function FindBar({ editor, scroller }: { editor: Editor; scroller: RefObject<HTMLElement | null> }) {
    const { t } = useTranslation();
    const { open, asked, query, matches, current, reveal } = useFind(editor);
    const editable = useEditable(editor);
    const [other, setOther] = useState("");
    const field = useRef<HTMLInputElement>(null);

    useShortcut("mod+f", () => openFind(editor), { allowInInput: true });
    useEffect(() => {
        if (!open) return;
        field.current?.focus();
        field.current?.select();
    }, [open, asked]);
    useEffect(() => {
        if (!reveal) return;
        const match = matches[current];
        if (!match) return;
        unfoldAt(editor, match.from);
        bringTo(scroller.current, editor.view.dom.querySelector(".found-current"));
        // Only when a match is asked for: an edit must not scroll.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reveal]);

    if (!open) return null;

    function onKeyDown(event: KeyboardEvent) {
        if (event.key === "Escape") closeFind(editor);
        else if (event.key === "Enter" && event.target === field.current)
            stepFind(editor, event.shiftKey ? -1 : 1);
        else return;
        event.preventDefault();
        event.stopPropagation();
    }

    return (
        <div
            role="search"
            aria-label={t("editor.find.label")}
            onKeyDown={onKeyDown}
            className="absolute end-4 top-3 z-20 flex w-86 max-w-[calc(100%-1rem)] flex-col max-md:end-2 max-md:top-2 gap-2 rounded-card border border-edge bg-surface shadow-float p-2 font-display"
        >
            <div className="flex items-center gap-1">
                <div className="relative min-w-0 flex-1">
                    <Input
                        ref={field}
                        aria-label={t("editor.find.words")}
                        placeholder={t("editor.find.words")}
                        value={query}
                        onValueChange={(words) => searchFor(editor, words)}
                        className={`${fieldClass} pe-18`}
                    />
                    <span
                        role="status"
                        className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-[13px] font-medium text-muted tabular-nums"
                    >
                        {query.trim() &&
                            (matches.length
                                ? t("editor.find.count", { current: current + 1, count: matches.length })
                                : t("editor.find.none"))}
                    </span>
                </div>
                <IconButton
                    icon="arrow-up"
                    label={t("editor.find.previous")}
                    className="size-8"
                    onClick={() => stepFind(editor, -1)}
                />
                <IconButton
                    icon="arrow-up"
                    iconClassName="rotate-180"
                    label={t("editor.find.next")}
                    className="size-8"
                    onClick={() => stepFind(editor, 1)}
                />
                <IconButton
                    icon="add"
                    iconClassName="rotate-45"
                    label={t("common.close")}
                    className="size-8"
                    onClick={() => closeFind(editor)}
                />
            </div>
            {editable && (
                <div className="flex items-center gap-1.5">
                    <Input
                        aria-label={t("editor.find.other")}
                        placeholder={t("editor.find.other")}
                        value={other}
                        onValueChange={setOther}
                        className={`${fieldClass} min-w-0 flex-1`}
                    />
                    <Button
                        variant="outline"
                        className="h-9 px-3 text-sm tracking-normal"
                        disabled={!matches.length}
                        onClick={() => replaceFound(editor, other)}
                    >
                        {t("editor.find.replace")}
                    </Button>
                    <Button
                        variant="outline"
                        className="h-9 px-3 text-sm tracking-normal"
                        disabled={!matches.length}
                        onClick={() => {
                            const count = replaceAllFound(editor, other);
                            toast.success(t("editor.find.replaced", { count }));
                        }}
                    >
                        {t("editor.find.all")}
                    </Button>
                </div>
            )}
        </div>
    );
}
