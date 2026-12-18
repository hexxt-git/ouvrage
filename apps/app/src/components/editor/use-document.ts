import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import type { AssistantMessage, DocumentDetails, EditState, ExportFormat } from "@ouvrage/shared";
import { toast } from "@ouvrage/ui/toast";
import { localeOf } from "@/i18n";
import { useTRPC, useTRPCClient } from "@/trpc";
import { proposeEdits } from "./review";
import type { Saving } from "./use-sync";

/** Changes the copy of a document the app already has, ahead of the server. */
export function usePatchDocument(id: string) {
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const { queryKey } = trpc.documents.get.queryOptions({ id });
    return (patch: (document: DocumentDetails) => Partial<DocumentDetails>) =>
        queryClient.setQueryData(queryKey, (document) => document && { ...document, ...patch(document) });
}

/** Everything people do to a document besides writing in it. Each shows at once, and a failure says so. */
export function useDocumentActions(id: string) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const patch = usePatchDocument(id);
    const { queryKey } = trpc.documents.get.queryOptions({ id });
    const onError = () => {
        toast.error(t("common.tryAgain"));
        void queryClient.invalidateQueries({ queryKey });
    };
    const dismiss = useMutation(trpc.documents.dismissIssue.mutationOptions({ onError }));
    const settle = useMutation(trpc.documents.settleEdits.mutationOptions({ onError }));
    const status = useMutation(
        trpc.documents.setStatus.mutationOptions({
            onError,
            onSuccess: ({ status }) => {
                patch(() => ({ status }));
                toast.success(t(`editor.statusSet.${status}`));
            },
        }),
    );
    const restore = useMutation(
        trpc.documents.restore.mutationOptions({
            onError,
            onSuccess: (document) => void queryClient.setQueryData(queryKey, document),
        }),
    );
    const check = useMutation(
        trpc.documents.check.mutationOptions({
            onError,
            onSuccess: () => patch(() => ({ review: "reading" })),
        }),
    );
    return {
        status,
        restore,
        check,
        dismissIssue(issueId: string, dismissed: boolean) {
            patch(({ issues }) => ({
                issues: issues.map((issue) => (issue.id === issueId ? { ...issue, dismissed } : issue)),
            }));
            dismiss.mutate({ id, issueId, dismissed });
        },
        settleEdits(edits: string[], state: EditState) {
            if (!edits.length) return;
            patch(({ messages }) => ({
                messages: messages.map((message) => ({
                    ...message,
                    edits: message.edits.map((edit) => (edits.includes(edit.id) ? { ...edit, state } : edit)),
                })),
            }));
            settle.mutate({ id, edits, state });
        },
    };
}

/** Makes a file of the document, or of one of its versions, and downloads it; one at a time. */
export function useExport(id: string, saving: Saving) {
    const { t, i18n } = useTranslation();
    const locale = localeOf(i18n.resolvedLanguage);
    const trpc = useTRPC();
    const { mutateAsync } = useMutation(trpc.documents.export.mutationOptions());
    const { mutate, isPending } = useMutation({
        mutationFn: async (input: { format: ExportFormat; versionId?: string }) => {
            // It must hold what is on the screen.
            await saving.flush();
            return mutateAsync({ id, locale, ...input });
        },
        onSuccess: ({ url, name }) => {
            const link = document.createElement("a");
            link.href = url;
            link.download = name;
            link.click();
        },
        onError: () => toast.error(t("editor.exportFailed")),
    });
    return { exporting: isPending, exportAs: mutate };
}

export type Question = { text: string; quote: string | null; section: string | null };
/** A question on its way: what has come of the answer, or why there is none. `off` can't be tried again. */
export type Answering = Question & {
    answer: string;
    /** An image is on its way. */
    drawing: boolean;
    failed: "failed" | "off" | null;
};

/** Asks the assistant, shows its answer as it comes, and puts the edits it proposes in the text. */
export function useAssistant(editor: Editor, id: string, saving: Saving) {
    const { i18n } = useTranslation();
    const locale = localeOf(i18n.resolvedLanguage);
    const client = useTRPCClient();
    const patch = usePatchDocument(id);
    const [answering, setAnswering] = useState<Answering | null>(null);
    const stream = useRef<{ unsubscribe: () => void }>(undefined);
    useEffect(() => () => stream.current?.unsubscribe(), []);

    async function ask(question: Question) {
        stream.current?.unsubscribe();
        setAnswering({ ...question, answer: "", drawing: false, failed: null });
        // It must read what is on the screen.
        await saving.flush();
        const keep = (message: AssistantMessage, suggestions?: string[]) =>
            patch(({ messages }) => ({
                ...(suggestions && { suggestions }),
                messages: [
                    ...messages,
                    {
                        id: crypto.randomUUID(),
                        from: "person",
                        edits: [],
                        text: question.text,
                        quote: question.quote,
                    },
                    message,
                ],
            }));
        const fail = (error: unknown) => {
            const code = (error as { data?: { code?: string } | null } | null)?.data?.code;
            const failed = code === "PRECONDITION_FAILED" ? "off" : "failed";
            setAnswering((shown) => shown && { ...shown, failed });
        };
        const asked = client.documents.ask.subscribe(
            { id, ...question, locale },
            {
                onData(event) {
                    if (event.type === "drawing")
                        return setAnswering((shown) => shown && { ...shown, drawing: true });
                    if (event.type === "text")
                        return setAnswering(
                            (shown) =>
                                shown && { ...shown, answer: shown.answer + event.text, drawing: false },
                        );
                    keep(event.message, event.suggestions);
                    setAnswering(null);
                    if (event.message.edits.length) proposeEdits(editor, event.message.edits);
                },
                onError: fail,
                // A stream that breaks opens again by itself, which would ask the same thing once more.
                onConnectionStateChange({ state, error }) {
                    if (state !== "connecting" || !error) return;
                    asked.unsubscribe();
                    fail(error);
                },
            },
        );
        stream.current = asked;
    }

    return {
        answering,
        ask: (question: Question) => void ask(question),
        stop() {
            stream.current?.unsubscribe();
            setAnswering(null);
        },
    };
}
