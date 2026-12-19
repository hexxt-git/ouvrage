import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { diffWords } from "./diff";
import { DiffText } from "./diff-text";

/** What is left alone between two changes is shown up to this many characters on each side. */
const AROUND = 70;

function Side({ old = false, children }: { old?: boolean; children: ReactNode }) {
    const { t } = useTranslation();
    return (
        <div
            className={cn(
                "relative py-2 ps-8 pe-3 text-[15px] leading-5.5 text-ink first:rounded-t-button last:rounded-b-button",
                old ? "bg-removed" : "bg-added",
            )}
        >
            <Icon
                name={old ? "minus" : "add"}
                className={cn(
                    "absolute start-2 top-2.5 size-4",
                    old ? "text-removed-mark" : "text-added-mark",
                )}
            />
            <span className="sr-only">{t(old ? "editor.history.removed" : "editor.newWording")}</span>
            {children}
        </div>
    );
}

/** The old wording in red over the new one in green. Without `before` the text is added as it is. */
export function DiffBlocks({ before, after }: { before: string; after: string }) {
    if (!before)
        return (
            <div>
                <Side>
                    <RichTextView markdown={after} links={false} />
                </Side>
            </div>
        );
    const parts = diffWords(before, after);
    return (
        <div>
            <Side old>
                <DiffText parts={parts} side="before" />
            </Side>
            {after && (
                <Side>
                    <DiffText parts={parts} side="after" />
                </Side>
            )}
        </div>
    );
}

function around(text: string, first: boolean, last: boolean) {
    const start = first ? "" : text.slice(0, AROUND);
    const end = last ? "" : text.slice(-AROUND);
    return start.length + end.length >= text.length ? text : `${start}…${end}`;
}

/** Both wordings in one run of text, with only the words around what changes. */
export function DiffLine({ before, after }: { before: string; after: string }) {
    if (!before)
        return (
            <div className="rounded-md bg-added px-2 py-1">
                <RichTextView markdown={after} links={false} />
            </div>
        );
    const parts = diffWords(before, after);
    return (
        <p>
            {parts.map(({ type, text }, index) =>
                type === "same" ? (
                    around(text, index === 0, index === parts.length - 1)
                ) : type === "removed" ? (
                    <del key={index} className="word-removed">
                        {text}
                    </del>
                ) : (
                    <ins key={index} className="word-added">
                        {text}
                    </ins>
                ),
            )}
        </p>
    );
}
