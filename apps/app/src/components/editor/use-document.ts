import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import {
    withDetail,
    type AssistantMessage,
    type AssistantStep,
    type DetailId,
    type DocumentDetails,
    type EditState,
    type ExportFormat,
    type ProposedEdit,
} from "@ouvrage/shared";
import { toast } from "@ouvrage/ui/toast";
import { localeOf } from "@/i18n";
import { upload } from "@/libs/upload";
import { useTRPC, useTRPCClient } from "@/trpc";
import { proposeEdits, withdrawEdits } from "./review";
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
    const press = useMutation(trpc.documents.settleAction.mutationOptions());
    const detail = useMutation({
        ...trpc.documents.setDetail.mutationOptions({ onError }),
        // One after the other: what a field holds last is what stays.
        scope: { id: `details:${id}` },
    });
    return {
        status,
        restore,
        check,
        setDetail(field: DetailId, value: string) {
            patch(({ details }) => ({ details: withDetail(details, field, value) }));
            detail.mutate({ id, field, value });
        },
        dismissIssue(issueId: string, dismissed: boolean) {
            patch(({ issues }) => ({
                issues: issues.map((issue) => (issue.id === issueId ? { ...issue, dismissed } : issue)),
            }));
            dismiss.mutate({ id, issueId, dismissed });
        },
        /** A button under an answer did what it must not do twice. */
        settleAction(actionId: string) {
            patch(({ messages }) => ({
                messages: messages.map((message) => ({
                    ...message,
                    actions: message.actions?.map((own) =>
                        own.id === actionId ? { ...own, done: true } : own,
                    ),
                })),
            }));
            press.mutate({ id, actionId });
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

export type Question = {
    text: string;
    quote: string | null;
    section: string | null;
    files?: File[];
    /** The question of the list whose answer it puts in the text. */
    answered?: string;
};
/** A question on its way: what has come of the answer, or why there is none. `off` can't be tried again. */
export type Answering = Question & {
    answer: string;
    /** Proposed so far, as they are in the text. */
    edits: ProposedEdit[];
    steps: AssistantStep[];
    /** An image is on its way. */
    drawing: boolean;
    failed: "failed" | "off" | null;
};

type Settle = (edits: string[], state: EditState) => void;

/** Asks the assistant, shows its answer as it comes, and puts each edit in the text as soon as it is proposed. */
export function useAssistant(editor: Editor, id: string, saving: Saving, settleEdits: Settle) {
    const { i18n } = useTranslation();
    const locale = localeOf(i18n.resolvedLanguage);
    const client = useTRPCClient();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const patch = usePatchDocument(id);
    const [answering, setAnswering] = useState<Answering | null>(null);
    const stream = useRef<{ unsubscribe: () => void }>(undefined);
    /** What became of edits while their answer was still being written: the server doesn't have them yet. */
    const early = useRef(new Map<string, EditState>());
    /** The edits in the text that came with the answer under way. */
    const arrived = useRef<string[]>([]);
    useEffect(() => () => stream.current?.unsubscribe(), []);

    /** Goes up with each request and when one is stopped, so that what it was preparing is dropped. */
    const turn = useRef(0);
    /** Ends the answer under way. What was accepted of it stays, what waits goes. */
    function giveUp() {
        turn.current++;
        stream.current?.unsubscribe();
        const waiting = arrived.current.filter((edit) => !early.current.has(edit));
        if (waiting.length) withdrawEdits(editor, waiting);
        arrived.current = [];
        early.current = new Map();
    }

    async function ask(question: Question) {
        giveUp();
        setAnswering({ ...question, answer: "", edits: [], steps: [], drawing: false, failed: null });
        const now = turn.current;
        const { files = [], ...request } = question;
        const keep = (message: AssistantMessage) =>
            patch(({ messages }) => ({
                messages: [
                    ...messages,
                    {
                        id: crypto.randomUUID(),
                        from: "person",
                        edits: [],
                        text: question.text,
                        quote: question.quote,
                        ...(files.length && {
                            files: files.map(({ name }, at) => ({
                                name,
                                href:
                                    message.steps?.find(({ id }) => id === `file-${at}`)?.found?.[0]?.href ??
                                    null,
                            })),
                        }),
                    },
                    message,
                ],
            }));
        const fail = (error: unknown) => {
            const code = (error as { data?: { code?: string } | null } | null)?.data?.code;
            const failed = code === "PRECONDITION_FAILED" ? "off" : "failed";
            giveUp();
            setAnswering((shown) => shown && { ...shown, edits: [], failed });
        };
        let given;
        try {
            // It must read what is on the screen.
            [given] = await Promise.all([
                Promise.all(files.map((file) => upload(client, file))),
                saving.flush(),
            ]);
        } catch (error) {
            if (now === turn.current) fail(error);
            return;
        }
        if (now !== turn.current) return;
        const asked = client.documents.ask.subscribe(
            { id, ...request, ...(given.length && { files: given }), locale },
            {
                onData(event) {
                    if (event.type === "drawing")
                        return setAnswering((shown) => shown && { ...shown, drawing: true });
                    if (event.type === "text")
                        return setAnswering(
                            (shown) =>
                                shown && { ...shown, answer: shown.answer + event.text, drawing: false },
                        );
                    if (event.type === "edit") {
                        proposeEdits(editor, [event.edit], !arrived.current.length);
                        arrived.current.push(event.edit.id);
                        return setAnswering(
                            (shown) =>
                                shown && { ...shown, edits: [...shown.edits, event.edit], drawing: false },
                        );
                    }
                    if (event.type === "step") {
                        const { step } = event;
                        return setAnswering(
                            (shown) =>
                                shown && {
                                    ...shown,
                                    steps: [...shown.steps.filter(({ id }) => id !== step.id), step],
                                },
                        );
                    }
                    const settled = early.current;
                    const { message } = event;
                    const late = message.edits.filter(({ id }) => !arrived.current.includes(id));
                    arrived.current = [];
                    early.current = new Map();
                    keep({
                        ...message,
                        edits: message.edits.map((edit) => ({
                            ...edit,
                            state: settled.get(edit.id) ?? edit.state,
                        })),
                    });
                    setAnswering(null);
                    void queryClient.invalidateQueries({
                        queryKey: trpc.questions.list.queryKey({ documentId: id }),
                    });
                    if (late.length) proposeEdits(editor, late);
                    for (const state of ["accepted", "rejected"] as const)
                        settleEdits(
                            [...settled].filter(([, became]) => became === state).map(([edit]) => edit),
                            state,
                        );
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
        settleEdits(edits: string[], state: EditState) {
            const now = edits.filter((edit) => arrived.current.includes(edit));
            for (const edit of now) early.current.set(edit, state);
            if (now.length)
                setAnswering(
                    (shown) =>
                        shown && {
                            ...shown,
                            edits: shown.edits.map((edit) =>
                                now.includes(edit.id) ? { ...edit, state } : edit,
                            ),
                        },
                );
            settleEdits(
                edits.filter((edit) => !now.includes(edit)),
                state,
            );
        },
        stop() {
            giveUp();
            setAnswering(null);
        },
    };
}
