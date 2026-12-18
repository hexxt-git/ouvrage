import { useQueryClient } from "@tanstack/react-query";
import { useSubscription } from "@trpc/tanstack-react-query";
import type { LiveEvent } from "@ouvrage/shared";
import { useTRPC, type Trpc } from "@/trpc";

/** Which queries each event makes stale. Events carry ids, never rows: the data is refetched. */
export function staleKeysFor(trpc: Trpc, event: LiveEvent) {
    switch (event.type) {
        case "document.created":
        case "document.updated":
        case "document.deleted":
            return [trpc.documents.list.queryKey()];
    }
}

/** One stream per tab for everything that changes for the signed-in user. */
export function useLiveUpdates() {
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const subscription = useSubscription(
        trpc.live.events.subscriptionOptions(undefined, {
            onData: (event) => {
                for (const queryKey of staleKeysFor(trpc, event)) {
                    void queryClient.invalidateQueries({ queryKey });
                }
            },
        }),
    );
    return { connected: subscription.status === "pending" };
}
