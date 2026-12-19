import { useEffect, useState } from "react";
import { NodeSelection } from "@tiptap/pm/state";
import { useEditor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { ASSISTANT_REQUEST_MAX, type DocumentDetails, type DocumentQuestion } from "@ouvrage/shared";
import type { Subject } from "./conversation";
import { useChatList } from "./document-view";
import { editorExtensions } from "./extensions";
import { useRememberedFolds } from "./folds";
import { useImageUploads } from "./image-uploads";
import { headingAt } from "./passages";
import {
    leaveIssue,
    openIssue,
    proposedIn,
    proposeEdits,
    reviewOf,
    setIssues,
    stepIssue,
    useReview,
    withdrawEdits,
    type OpenIssue,
} from "./review";
import { useAssistant, useDocumentActions, type Question } from "./use-document";
import { useQuestions } from "./use-questions";
import { useSync } from "./use-sync";

/** A check shorter than this isn't worth a word. */
const CHECK_UNSEEN_MS = 4000;

/** One open document and all that is done to it. */
export function useDesk(document: DocumentDetails) {
    const { t } = useTranslation();
    const [content] = useState(document.markdown);
    const label = t("editor.text", { title: document.title });
    const editor = useEditor({
        extensions: editorExtensions,
        content,
        contentType: "markdown",
        editorProps: {
            attributes: {
                class: "document",
                "aria-label": label,
                spellcheck: "false",
                autocorrect: "off",
            },
        },
    });
    const { id, issues, messages, status } = document;
    const editable = status !== "approved" && !document.archived;
    useRememberedFolds(editor, id);
    useImageUploads();
    const saving = useSync(editor, document);
    const { dismissIssue, check, settleEdits, ...actions } = useDocumentActions(id);
    const assistant = useAssistant(editor, id, saving, settleEdits);
    const [, setList] = useChatList();
    const questions = useQuestions(id, () => setList("questions"));
    const [subject, setSubject] = useState<Subject | null>(null);

    useEffect(() => {
        editor.setEditable(editable, false);
        // Nothing hears of it without a transaction, and an update would save the document.
        editor.view.dispatch(editor.state.tr);
    }, [editor, editable]);
    useEffect(() => setIssues(editor, issues), [editor, issues]);

    // The text has these keys itself, and in a field they move the caret.
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            const { altKey, key, target, defaultPrevented } = event;
            if (defaultPrevented || !altKey || (key !== "ArrowDown" && key !== "ArrowUp")) return;
            if (target instanceof Element && target.closest("input, textarea")) return;
            if (stepIssue(editor, key === "ArrowDown" ? 1 : -1)) event.preventDefault();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [editor]);

    // Those of a colleague's request arrive with the messages.
    useEffect(() => {
        const { edits, seen } = reviewOf(editor.state);
        const shown = new Set(edits.map((edit) => edit.id));
        const settled = messages.flatMap(({ edits }) =>
            edits.filter(({ id, state }) => state !== "pending" && shown.has(id)).map(({ id }) => id),
        );
        if (settled.length) withdrawEdits(editor, settled);
        const waiting = messages.flatMap(({ edits }) =>
            edits.filter(({ id, state }) => state === "pending" && !seen.includes(id)),
        );
        if (waiting.length) proposeEdits(editor, waiting, false);
    }, [editor, messages]);

    const review = useReview(editor);

    const reading = document.review === "reading";
    const [asked, setAsked] = useState(false);
    const [late, setLate] = useState(false);
    useEffect(() => {
        if (!reading) return;
        const timer = setTimeout(() => setLate(true), CHECK_UNSEEN_MS);
        return () => {
            clearTimeout(timer);
            setLate(false);
            setAsked(false);
        };
    }, [reading]);

    return {
        ...actions,
        issuesOpen: review.open.length + new Set(proposedIn(review).map(({ issue }) => issue.id)).size,
        document,
        editor,
        editable,
        saving,
        /** Worth saying: asked for, or long. The short checks while one writes go unseen. */
        checking: check.isPending || (reading && (asked || late)),
        /** Has the review read the text now. */
        async check() {
            // It must read what is on the screen.
            await saving.flush();
            setAsked(true);
            check.mutate({ id });
        },
        answering: assistant.answering,
        stop: assistant.stop,
        settleEdits: assistant.settleEdits,
        ask: (question: Question) => assistant.ask(question),
        questions,
        /** Has the answer to a question of the list put in the text. */
        workIn({ question: { id, prompt }, answer }: DocumentQuestion) {
            assistant.ask({
                // The assistant has the whole answer in the list.
                text: t("questions.workInRequest", {
                    prompt,
                    answer: answer?.text,
                    interpolation: { escapeValue: false },
                }).slice(0, ASSISTANT_REQUEST_MAX),
                quote: null,
                section: null,
                answered: id,
            });
        },
        /** Has the assistant propose the change that settles an issue. */
        fixIssue({ id, summary, quote, section }: OpenIssue) {
            openIssue(editor, null);
            assistant.ask({
                text: t("editor.fixRequest", { summary, interpolation: { escapeValue: false } }),
                quote,
                section,
                issue: id,
            });
        },
        subject,
        clearSubject: () => setSubject(null),
        /** Takes the selected text or image as the subject of the next request; or that request is for a new image. */
        askAbout(draw = false) {
            const { doc, selection } = editor.state;
            const image = selection instanceof NodeSelection && selection.node.type.name === "image";
            const { alt, src } = image ? selection.node.attrs : {};
            const quote = image
                ? `![${alt}](${src})`
                : doc.textBetween(selection.from, selection.to, "\n").trim();
            setSubject((last) => ({
                quote: (!draw && quote) || null,
                draw,
                section: headingAt(doc, selection.from) || null,
                at: (last?.at ?? 0) + 1,
            }));
        },
        dismiss(issueId: string) {
            if (reviewOf(editor.state).active === issueId) leaveIssue(editor, issueId);
            dismissIssue(issueId, true);
        },
        bringBack: (ids: string[]) => ids.forEach((issueId) => dismissIssue(issueId, false)),
    };
}

export type Desk = ReturnType<typeof useDesk>;
