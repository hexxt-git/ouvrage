import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "@ouvrage/ui/toast";
import { localeOf } from "@/i18n";
import { upload } from "@/libs/upload";
import { useTRPC, useTRPCClient } from "@/trpc";

const uploadsOf = (projectId: string | null) => ["knowledge", "upload", projectId];

/**
 * Stores files and adds them to the knowledge base, tagged with a project when there is one. `uploading` names those on their way,
 * also after leaving the page and coming back.
 */
export function useAdding(projectId: string | null) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const client = useTRPCClient();
    const queryClient = useQueryClient();
    const locale = localeOf(i18n.resolvedLanguage);
    const add = useMutation({
        mutationKey: uploadsOf(projectId),
        mutationFn: async (file: File) => {
            const { key, name } = await upload(client, file);
            await client.knowledge.addFile.mutate({
                file: { key, name },
                projectIds: projectId ? [projectId] : [],
                locale,
            });
            await queryClient.invalidateQueries({ queryKey: trpc.knowledge.pathKey() });
        },
        onError: (_, { name }) =>
            toast.error(t("knowledge.notAdded", { name }), { description: t("common.tryAgain") }),
    });
    const uploading = useMutationState({
        filters: { mutationKey: uploadsOf(projectId), status: "pending" },
        select: ({ state, mutationId }) => ({ id: mutationId, name: (state.variables as File).name }),
    });
    return { uploading, add: (files: File[]) => files.forEach((file) => add.mutate(file)) };
}
