import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { DocumentQuestion } from "@ouvrage/shared";
import { toast } from "@ouvrage/ui/toast";
import { useTRPC } from "@/trpc";

/** What is still to be found out for a document, and what people do about it. */
export function useQuestions(documentId: string, onOpen: () => void) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const { data: questions = [] } = useQuery(trpc.questions.list.queryOptions({ documentId }));
    /** The one whose input is shown. */
    const [opened, setOpened] = useState<string | null>(null);
    const key = trpc.questions.list.queryKey({ documentId });
    const onSuccess = (after: DocumentQuestion[]) => void queryClient.setQueryData(key, after);
    const said = { onSuccess, onError: () => void toast.error(t("common.tryAgain")) };
    const keep = useMutation(
        trpc.questions.keep.mutationOptions({ onSuccess, networkMode: "always", scope: { id: "questions" } }),
    );
    const answer = useMutation(trpc.questions.answer.mutationOptions({ onSuccess }));
    const drop = useMutation(trpc.questions.drop.mutationOptions(said));
    const send = useMutation(trpc.questions.send.mutationOptions(said));
    const look = useMutation(trpc.questions.look.mutationOptions());
    const of = (questionId: string) => ({ documentId, questionId });
    return {
        documentId,
        questions,
        opened: questions.some(({ question }) => question.id === opened) ? opened : null,
        open(questionId: string | null) {
            setOpened(questionId);
            if (questionId) onOpen();
        },
        keep: (questionId: string, value: unknown, source: string | null) =>
            keep.mutateAsync({ ...of(questionId), value: value as never, source }),
        answer: answer.mutateAsync,
        look: look.mutateAsync,
        drop: (questionId: string) => drop.mutate(of(questionId)),
        send: (questionId: string, emails: string[]) => send.mutate({ ...of(questionId), emails }),
    };
}

export type Questions = ReturnType<typeof useQuestions>;
