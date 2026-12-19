import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { diffWords } from "./diff";

/** What is left alone between two changes is shown up to this many characters on each side. */
const AROUND = 70;

/** What stays between two changes, or before the `first` and after the `last`, cut down to `most` on each side. */
export function around(text: string, first: boolean, last: boolean, most = AROUND) {
    const start = first ? "" : text.slice(0, most);
    const end = last ? "" : text.slice(-most);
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
