import { useEffect, useState } from "react";
import { NodeSelection } from "@tiptap/pm/state";
import { useEditor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import {
    ASSISTANT_REQUEST_MAX,
    detailGroups,
    type DetailId,
    type DocumentDetails,
    type DocumentQuestion,
} from "@ouvrage/shared";
import type { Subject } from "./conversation";
import { useChatList } from "./document-view";
import { editorExtensions } from "./extensions";
import { useRememberedFolds } from "./folds";
import { useImageUploads } from "./image-uploads";
import { headingAt } from "./passages";
import {
    leaveIssue,
    openIssue,
    proposeEdits,
    reviewOf,
    setIssues,
    stepIssue,
    type OpenIssue,
} from "./review";
import { useAssistant, useDocumentActions, type Question } from "./use-document";
import { useQuestions } from "./use-questions";
import { useSync } from "./use-sync";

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
    const { dismissIssue, check, setDetail, settleEdits, ...actions } = useDocumentActions(id);
    const assistant = useAssistant(editor, id, saving, settleEdits);
    const [, setList] = useChatList();
    const questions = useQuestions(id, () => setList("questions"));
    /** A request that puts a setting that just changed in the text. */
    const [offer, setOffer] = useState<string | null>(null);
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
        const shown = new Set(reviewOf(editor.state).edits.map((edit) => edit.id));
        const waiting = messages.flatMap(({ edits }) =>
            edits.filter(({ id, state }) => state === "pending" && !shown.has(id)),
        );
        if (waiting.length) proposeEdits(editor, waiting, false);
    }, [editor, messages]);

    return {
        ...actions,
        document,
        editor,
        editable,
        saving,
        checking: check.isPending || document.review === "reading",
        /** Has the review read the text now. */
        async check() {
            // It must read what is on the screen.
            await saving.flush();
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
        offer,
        setDetail(field: DetailId, value: string) {
            setDetail(field, value);
            if (field !== "client" && field !== "contractor") return;
            const { label } = detailGroups(document.kind, document.details)
                .flatMap(({ fields }) => fields)
                .find((item) => item.id === field)!;
            setOffer(
                value
                    ? t("editor.details.putIn", {
                          name: t(`editor.details.fields.${label}`),
                          value,
                          interpolation: { escapeValue: false },
                      })
                    : null,
            );
        },
        /** Asks about an issue at once, with its passage. */
        askIssue({ summary, quote, section }: OpenIssue) {
            openIssue(editor, null);
            assistant.ask({
                text: t("editor.askIssue", { summary, interpolation: { escapeValue: false } }),
                quote,
                section,
            });
        },
        /** A request that stands on its own, like those suggested. */
        askFor: (text: string) => assistant.ask({ text, quote: null, section: null }),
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
