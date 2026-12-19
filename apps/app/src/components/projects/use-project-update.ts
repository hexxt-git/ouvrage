import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ProjectDetails } from "@ouvrage/shared";
import { useTRPC, useTRPCClient } from "@/trpc";

type Details = Pick<ProjectDetails, "name" | "client" | "brief">;

/** Changes some of a project's details. It is over once every list shows them. */
export function useProjectUpdate({ id, name, client, brief }: Details & Pick<ProjectDetails, "id">) {
    const trpc = useTRPC();
    const api = useTRPCClient();
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (change: Partial<Details>) =>
            api.projects.update.mutate({ id, name, client, brief, ...change }),
        onSuccess: () =>
            Promise.all(
                [trpc.projects, trpc.overview, trpc.documents].map((part) =>
                    queryClient.invalidateQueries({ queryKey: part.pathKey() }),
                ),
            ),
    });
}
