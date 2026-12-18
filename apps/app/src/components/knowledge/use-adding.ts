import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "@ouvrage/ui/toast";
import { localeOf } from "@/i18n";
import { upload } from "@/libs/upload";
import { useTRPC, useTRPCClient } from "@/trpc";

const UPLOADS = ["knowledge", "upload"];

type Upload = { file: File; projectIds: string[] };

/**
 * Stores files and adds them to the knowledge base, tagged with some projects. `uploading` names those on their way,
 * also after leaving the page: all of them, or with `projectId` those tagged with it.
 */
export function useAdding(projectId: string | null = null) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const client = useTRPCClient();
    const queryClient = useQueryClient();
    const locale = localeOf(i18n.resolvedLanguage);
    const add = useMutation({
        mutationKey: UPLOADS,
        mutationFn: async ({ file, projectIds }: Upload) => {
            const { key, name } = await upload(client, file);
            await client.knowledge.addFile.mutate({ file: { key, name }, projectIds, locale });
            await queryClient.invalidateQueries({ queryKey: trpc.knowledge.pathKey() });
        },
        onError: (_, { file: { name } }) =>
            toast.error(t("knowledge.notAdded", { name }), { description: t("common.tryAgain") }),
    });
    const uploading = useMutationState({
        filters: {
            mutationKey: UPLOADS,
            status: "pending",
            predicate: ({ state }) =>
                projectId === null || (state.variables as Upload).projectIds.includes(projectId),
        },
        select: ({ state, mutationId }) => ({ id: mutationId, name: (state.variables as Upload).file.name }),
    });
    return {
        uploading,
        add: (files: File[], projectIds = projectId ? [projectId] : []) =>
            files.forEach((file) => add.mutate({ file, projectIds })),
    };
}
