import { keepPreviousData, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { ProjectStatus } from "@ouvrage/shared";
import { useTRPC } from "@/trpc";

/** The workspace's projects, newest first, a page at a time. `projects` is undefined until the first one. */
export function useProjects({
    status,
    running,
    archived,
    search,
}: {
    status?: ProjectStatus;
    /** Leaves out the complete ones. */
    running?: boolean;
    /** Those put away, and only those. */
    archived?: boolean;
    search?: string;
}) {
    const trpc = useTRPC();
    const query = useInfiniteQuery(
        trpc.projects.list.infiniteQueryOptions(
            { status, running, archived, search: search?.trim() || undefined },
            { getNextPageParam: (page) => page.next, placeholderData: keepPreviousData },
        ),
    );
    const first = query.data?.pages[0];
    return {
        projects: query.data?.pages.flatMap((page) => page.entries),
        counts: first?.counts,
        archivedCount: first?.archived,
        total: first?.total,
        failed: query.isError,
        hasMore: query.hasNextPage,
        loadingMore: query.isFetchingNextPage,
        loadMore: () => {
            if (query.hasNextPage && !query.isFetching) void query.fetchNextPage();
        },
    };
}

export function useCreateProject() {
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    return useMutation(
        trpc.projects.create.mutationOptions({
            onSuccess: () =>
                Promise.all([
                    queryClient.invalidateQueries({ queryKey: trpc.projects.pathKey() }),
                    queryClient.invalidateQueries({ queryKey: trpc.overview.pathKey() }),
                ]),
        }),
    );
}
