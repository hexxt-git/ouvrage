import type { KeyboardEvent } from "react";
import type { Editor } from "@tiptap/react";
import { openIssue, stepIssue, type OpenIssue } from "./review";

/** While focus is on an open issue: arrows go to the others, Delete dismisses it, Escape goes back to the text. */
export const issueKeys =
    (editor: Editor, { id, to }: OpenIssue, onDismiss: (id: string) => void) =>
    (event: KeyboardEvent) => {
        const action = {
            ArrowDown: () => stepIssue(editor, 1),
            ArrowUp: () => stepIssue(editor, -1),
            Delete: () => editor.isEditable && onDismiss(id),
            Backspace: () => editor.isEditable && onDismiss(id),
            Escape: () => {
                openIssue(editor, null);
                editor.commands.focus(to, { scrollIntoView: false });
            },
        }[event.key];
        if (!action) return;
        event.preventDefault();
        action();
    };
