import type { Editor } from "@tiptap/react";
import type { TextEditorAdapter } from "@ouvrage/ui/trigger-menu";

/** Lets ui-sdk's menu read and write the document. Offsets are ProseMirror positions, the same within a line. */
export function adapterFor(editor: Editor): TextEditorAdapter {
    return {
        get element() {
            return editor.isDestroyed ? undefined : editor.view.dom;
        },
        textBefore(length) {
            const { $from, empty } = editor.state.selection;
            if (!empty || !$from.parent.isTextblock) return null;
            const start = Math.max(0, $from.parentOffset - length);
            const text = $from.parent.textBetween(start, $from.parentOffset, undefined, "\ufffc");
            const offset = $from.start() + start;
            // A match may start a line, and only a line break says that one starts here.
            return start ? { text, offset } : { text: `\n${text}`, offset: offset - 1 };
        },
        selection() {
            const { from, to } = editor.state.selection;
            return editor.view.hasFocus() ? { start: from, end: to } : null;
        },
        rectAt(offset) {
            const { left, top, bottom } = editor.view.coordsAtPos(offset);
            return { x: left, y: top, width: 0, height: bottom - top };
        },
        replace({ start, end }, content) {
            editor.commands.insertContentAt(
                { from: start, to: end },
                typeof content === "string" ? content : content.label,
            );
        },
        composing: () => editor.view.composing,
        subscribe(listener) {
            const onTransaction = ({ transaction: tr }: { transaction: Editor["state"]["tr"] }) => {
                if (tr.docChanged) {
                    const { from } = editor.state.selection;
                    const typed = tr.steps.length === 1 && tr.doc.content.size - tr.before.content.size;
                    const inserted =
                        typeof typed === "number" && typed > 0 && typed <= from
                            ? tr.doc.textBetween(from - typed, from, undefined, "\ufffc")
                            : "";
                    listener({
                        type: "input",
                        inserted,
                        range: { start: from - inserted.length, end: from - inserted.length },
                        user: editor.view.hasFocus() && tr.getMeta("addToHistory") !== false,
                    });
                } else if (tr.selectionSet) listener({ type: "selection" });
            };
            const { dom } = editor.view;
            const onStart = () => listener({ type: "compositionstart" });
            const onEnd = () => listener({ type: "compositionend" });
            editor.on("transaction", onTransaction);
            dom.addEventListener("compositionstart", onStart);
            dom.addEventListener("compositionend", onEnd);
            return () => {
                editor.off("transaction", onTransaction);
                dom.removeEventListener("compositionstart", onStart);
                dom.removeEventListener("compositionend", onEnd);
            };
        },
    };
}
