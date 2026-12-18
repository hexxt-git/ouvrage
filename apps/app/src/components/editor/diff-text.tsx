import type { DiffPart } from "./diff";

/** One side of a diff, its changed words marked. The classes are in `document.css`, shared with the text. */
export function DiffText({ parts, side }: { parts: DiffPart[]; side: "before" | "after" }) {
    return parts.map(({ type, text }, index) => {
        if (type === "same") return text;
        if (side === "before" && type === "removed")
            return (
                <del key={index} className="word-removed">
                    {text}
                </del>
            );
        if (side === "after" && type === "added")
            return (
                <ins key={index} className="word-added">
                    {text}
                </ins>
            );
        return null;
    });
}
