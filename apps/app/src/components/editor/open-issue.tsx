import type { KeyboardEvent } from "react";
import { Link } from "@tanstack/react-router";
import type { Editor } from "@tiptap/react";
import type { ReviewIssue } from "@ouvrage/shared";
import { DocumentIcon } from "@/components/projects/document-icon";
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

/** The passage it contradicts; this document's own is open in the text. */
export function OtherSide({
    against: { document, section, quote },
    project,
}: {
    against: NonNullable<ReviewIssue["against"]>;
    /** The project's id. */
    project: string;
}) {
    return (
        <Link
            to="/projects/$id/documents/$documentId"
            params={{ id: project, documentId: document.id }}
            className="flex flex-col gap-2.5 rounded-button border border-edge bg-surface p-3 outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
        >
            <span className="flex items-center gap-2.5">
                <DocumentIcon kind={document.kind} className="h-8 w-6.5" />
                <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm leading-5 font-semibold text-ink">
                        {document.title}
                    </span>
                    <span className="truncate text-[13px] leading-4.5 font-medium text-muted">{section}</span>
                </span>
            </span>
            <q className="border-s-2 border-issue-contradiction ps-2.5 font-sans text-sm leading-5.5 text-ink quotes-none">
                {quote}
            </q>
        </Link>
    );
}
