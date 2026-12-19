import type { ReactNode } from "react";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import type { ProposedEdit } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { IconButton } from "@ouvrage/ui/icon-button";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { useChangeName } from "./change-name";
import type { Settle } from "./changes";
import { diffWords, type DiffPart } from "./diff";
import { around } from "./diff-view";
import { acceptChanges, changesFor, goToChange, rejectChanges, useEditable, useReview } from "./review";

const smallButton = "h-8 px-3 text-sm tracking-normal";
const focusClass = "outline-none focus-visible:ring-2 focus-visible:ring-ring";
/** The words kept on each side of a change, in characters: the whole sentence is in the text. */
const CONTEXT = 36;

/** The edits that came with an answer, under the sections they are in: the old line and the new one. */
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
    const changeOf = ({ id }: ProposedEdit) => waiting.find(({ edits }) => edits[0]!.id === id);
    /** An edit is settled with the others of its line, under the id of the first. */
    const goTo = ({ id }: ProposedEdit) =>
        goToChange(editor, changes.find(({ edits }) => edits.some((edit) => edit.id === id))!.id);
    const groups: { name: string; edits: ProposedEdit[] }[] = [];
    for (const edit of edits) {
        const name = nameOf(edit);
        const last = groups.at(-1);
        if (last?.name === name) last.edits.push(edit);
        else groups.push({ name, edits: [edit] });
    }
    return (
        <div
            role="group"
            aria-label={t("editor.inAnswer", { count: edits.length })}
            className="flex w-full flex-col gap-3.5 font-display"
        >
            {groups.map(({ name, edits }) => {
                const first = edits.find(changeOf);
                return (
                    <section key={edits[0]!.id} aria-label={name} className="flex flex-col gap-1.5">
                        {first ? (
                            <BaseButton
                                onClick={() => goTo(first)}
                                className={cn(
                                    "max-w-full cursor-pointer self-start truncate rounded-sm text-sm leading-5 font-semibold text-ink hover:text-link",
                                    focusClass,
                                )}
                            >
                                {name}
                            </BaseButton>
                        ) : (
                            <p className="truncate text-sm leading-5 font-semibold text-ink-soft">{name}</p>
                        )}
                        <ul className="flex flex-col gap-1.5">
                            {edits.map((edit) => {
                                const change = changeOf(edit);
                                return (
                                    <li key={edit.id} className="flex items-center gap-1">
                                        <ChangedLines edit={edit} onOpen={change && (() => goTo(edit))} />
                                        {change && editable ? (
                                            <span className="flex shrink-0">
                                                <IconButton
                                                    icon="add"
                                                    iconClassName="rotate-45"
                                                    side="top"
                                                    label={t("editor.rejectIn", { section: name })}
                                                    className="size-7.5"
                                                    onClick={() =>
                                                        onSettle(rejectChanges(editor, [change]), "rejected")
                                                    }
                                                />
                                                <IconButton
                                                    icon="check"
                                                    side="top"
                                                    label={t("editor.acceptIn", { section: name })}
                                                    className="size-7.5"
                                                    onClick={() =>
                                                        onSettle(acceptChanges(editor, [change]), "accepted")
                                                    }
                                                />
                                            </span>
                                        ) : (
                                            <Became state={edit.state} />
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                );
            })}
            {editable && waiting.length > 1 && (
                <div className="flex justify-end gap-1.5">
                    <Button
                        variant="outline"
                        className={smallButton}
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

/** The line as it was and as it becomes, or one of them when words only go or only come. */
function ChangedLines({
    edit: { before, after, blocks, image, state },
    onOpen,
}: {
    edit: ProposedEdit;
    /** Shows it in the text, while it waits there. */
    onOpen: (() => void) | undefined;
}) {
    const boxClass = cn(
        "block min-w-0 flex-1 overflow-hidden rounded-button text-start font-sans text-sm leading-5 text-ink",
        state === "rejected" && "opacity-55",
    );
    if (blocks || image || !before)
        return (
            <div className={boxClass}>
                {blocks && (
                    <Line side="removed">
                        <span className={cn("line-clamp-2", struck)}>{before.split("\n").join(" · ")}</span>
                    </Line>
                )}
                {after && (
                    <Line side="added">
                        <span className="relative block max-h-48 overflow-y-auto">
                            <RichTextView markdown={after} links={false} />
                        </span>
                    </Line>
                )}
            </div>
        );
    const parts = diffWords(before, after);
    const lines = (["removed", "added"] as const).map(
        (side) =>
            parts.some(({ type }) => type === side) && (
                <Line key={side} side={side}>
                    <Excerpt parts={parts} side={side} />
                </Line>
            ),
    );
    if (!onOpen) return <div className={boxClass}>{lines}</div>;
    return (
        <BaseButton onClick={onOpen} className={cn(boxClass, "cursor-pointer", focusClass)}>
            {lines}
        </BaseButton>
    );
}

const Line = ({ side, children }: { side: "removed" | "added"; children: ReactNode }) => (
    <span className={cn("flex gap-2 px-2 py-1.5", side === "added" ? "bg-added" : "bg-removed")}>
        <Icon
            name={side === "added" ? "add" : "minus"}
            className={cn(
                "mt-0.75 size-3.5 shrink-0",
                side === "added" ? "text-added-mark" : "text-removed-mark",
            )}
        />
        <span className="min-w-0 flex-1 wrap-anywhere">{children}</span>
    </span>
);

const struck = "line-through decoration-removed-mark decoration-[1.5px]";

/** One side of the change, with a few words around it. */
function Excerpt({ parts, side }: { parts: DiffPart[]; side: "removed" | "added" }) {
    // A line that only goes or only comes has no words to tell from the others.
    if (parts.length === 1) {
        const [{ text }] = parts as [DiffPart];
        return side === "added" ? text : <del className={struck}>{text}</del>;
    }
    return parts.map(({ type, text }, index) => {
        if (type === "same") return around(text, index === 0, index === parts.length - 1, CONTEXT);
        if (type !== side) return null;
        return side === "added" ? (
            <ins key={index} className="font-semibold text-added-mark no-underline">
                {text}
            </ins>
        ) : (
            <del key={index} className={cn("font-semibold text-removed-mark", struck)}>
                {text}
            </del>
        );
    });
}

/** What became of a change that no longer waits. */
function Became({ state }: { state: ProposedEdit["state"] }) {
    const { t } = useTranslation();
    const label = t(`editor.became.${state}`);
    if (state === "pending")
        return <span className="w-20 shrink-0 ps-1.5 text-[13px] leading-4.5 text-muted">{label}</span>;
    return (
        <span className="flex size-7.5 shrink-0 items-center justify-center">
            <Icon
                name={state === "accepted" ? "check" : "add"}
                className={cn("size-4", state === "accepted" ? "text-added-mark" : "rotate-45 text-muted")}
            />
            <span className="sr-only">{label}</span>
        </span>
    );
}
