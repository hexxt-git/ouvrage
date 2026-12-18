import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { localeOf } from "@/i18n";
import { useTRPC } from "@/trpc";

/** What the agent finds on the company's website while the other questions are answered. */
export function useResearch(website: string | null) {
    const { i18n } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const start = useMutation(
        trpc.research.start.mutationOptions({
            onSuccess: (_, { website }) =>
                queryClient.invalidateQueries({ queryKey: trpc.research.result.queryKey({ website }) }),
        }),
    );
    const started = website !== null && start.variables?.website === website;
    // Already there, unless the step was left before it was asked for.
    const look = useQuery(
        trpc.research.look.queryOptions(
            { website: website! },
            { enabled: started, staleTime: Infinity, retry: false },
        ),
    );
    const { data } = useQuery(
        trpc.research.result.queryOptions(
            { website: website! },
            {
                enabled: started && start.isSuccess,
                staleTime: 0,
                // The live stream tells of every page; this is for when it is cut.
                refetchInterval: ({ state }) => (state.data?.status === "reading" ? 5000 : false),
            },
        ),
    );
    const status = started && start.isError ? "failed" : (data?.status ?? "reading");
    return {
        status: website === null ? ("none" as const) : status,
        site: website === null ? undefined : look.data,
        pages: data?.pages ?? [],
        company: data?.company ?? null,
        start: (website: string) => start.mutate({ website, locale: localeOf(i18n.resolvedLanguage) }),
    };
}
