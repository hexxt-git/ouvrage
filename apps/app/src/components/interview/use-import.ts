import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { TRPCClientError } from "@trpc/client";
import { useTranslation } from "react-i18next";
import { toast } from "@ouvrage/ui/toast";
import { localeOf } from "@/i18n";
import { untilReached } from "@/libs/unsent";
import { useTRPC, useTRPCClient } from "@/trpc";
import type { useUploads } from "./use-uploads";

/** Makes documents of files as they stand, then shows the audit of the one, or the project when there are several. */
export function useImport(
    projectId: string,
    uploads: ReturnType<typeof useUploads>,
    onImported: (documentId: string) => void,
) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const client = useTRPCClient();
    const one = useMutation(trpc.interviews.importFile.mutationOptions(untilReached));
    const [current, setCurrent] = useState<string | null>(null);
    const [failed, setFailed] = useState<{ name: string; unread: boolean } | null>(null);
    /** Those that became documents, so that trying again doesn't make them twice. */
    const [done] = useState(() => new Map<File, string>());

    /** For a file that was taken for the document and is only material: the questions, answered from it. */
    async function askInstead(files: File[]) {
        const interview = crypto.randomUUID();
        const locale = localeOf(i18n.resolvedLanguage);
        try {
            const given = await uploads.send(files);
            await client.interviews.attach.mutate({
                projectId,
                interviewId: interview,
                files: given,
                locale,
            });
        } catch {
            return void toast.error(t("common.tryAgain"));
        }
        void navigate({ to: "/projects/$id/new", params: { id: projectId }, search: { interview } });
    }

    /** `told`: the agent took them for documents by itself, and may be wrong. */
    async function start(files: File[], { told = false } = {}) {
        setFailed(null);
        for (const file of files) {
            if (done.has(file)) continue;
            setCurrent(file.name);
            try {
                const [sent] = await uploads.send([file]);
                const { key, name } = sent!;
                const locale = localeOf(i18n.resolvedLanguage);
                let made = null;
                while (!made) made = await one.mutateAsync({ projectId, file: { key, name }, locale });
                done.set(file, made.id);
                if (made.incomplete) toast.error(made.title, { description: made.incomplete });
            } catch (error) {
                const code = error instanceof TRPCClientError ? error.data?.code : undefined;
                setFailed({ name: file.name, unread: code === "UNPROCESSABLE_CONTENT" });
                setCurrent(null);
                return;
            }
        }
        for (const queryKey of [trpc.projects.pathKey(), trpc.documents.list.pathKey()])
            void queryClient.invalidateQueries({ queryKey });
        toast.success(t("interview.import.done", { count: files.length }), {
            ...(told && {
                action: { label: t("interview.import.askInstead"), onAction: () => void askInstead(files) },
            }),
        });
        setCurrent(null);
        if (files.length === 1) return onImported(done.get(files[0]!)!);
        void navigate({ to: "/projects/$id", params: { id: projectId } });
    }

    return { start, current, failed };
}
