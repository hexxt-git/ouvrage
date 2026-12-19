import type { Editor } from "@tiptap/react";
import type { ComparedPassage } from "@ouvrage/shared";
import { bringTo } from "./bring-to";
import { unfoldAt } from "./folds";
import { findPassage } from "./passages";
import { scrollerOf } from "./pointer-drag";

const SHOWN_MS = 2400;

/** Scrolls to a passage and lights its line for a moment; false when the text no longer has it. */
export function showPassage(editor: Editor, { section, quote }: ComparedPassage): boolean {
    const found = findPassage(editor.state.doc, section, quote) ?? findPassage(editor.state.doc, "", quote);
    if (!found) return false;
    unfoldAt(editor, found.from);
    const { node } = editor.view.domAtPos(found.from);
    const element = node instanceof HTMLElement ? node : node.parentElement;
    const line = element?.closest<HTMLElement>("p, li, td, th, h1, h2, h3, h4") ?? element;
    if (!line) return false;
    bringTo(scrollerOf(editor.view.dom), line);
    // Not a class: the editor would take a change of attributes for one of the text.
    line.animate?.(
        [
            { backgroundColor: "color-mix(in srgb, var(--color-link) 22%, transparent)" },
            { backgroundColor: "transparent" },
        ],
        { duration: SHOWN_MS, easing: "ease-in" },
    );
    return true;
}
