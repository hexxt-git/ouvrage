import { useEffect, useEffectEvent, useState } from "react";
import { flushSync } from "react-dom";
import type { QueryKey } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useSubscription } from "@trpc/tanstack-react-query";
import type { LiveEvent } from "@ouvrage/shared";
import { useTRPC, type Trpc } from "@/trpc";

/** Which queries each event makes stale. Events carry ids, never rows: the data is refetched. */
function staleKeysFor(trpc: Trpc, event: LiveEvent): QueryKey[] {
    switch (event.type) {
        case "organization.changed":
            return [
                trpc.organizations.current.queryKey(),
                trpc.organizations.team.queryKey(),
                trpc.organizations.mine.queryKey(),
            ];
        case "log.added":
            return [trpc.logs.pathKey()];
        case "projects.changed":
            return [trpc.projects.pathKey(), trpc.overview.pathKey(), trpc.documents.list.pathKey()];
        case "document.changed":
            return [
                trpc.documents.get.queryKey({ id: event.documentId }),
                trpc.audits.get.queryKey({ documentId: event.documentId }),
                trpc.documents.recent.queryKey(),
                trpc.documents.list.pathKey(),
            ];
        case "questions.changed":
            return [trpc.questions.list.queryKey({ documentId: event.documentId })];
        case "sources.changed":
            return [trpc.knowledge.pathKey()];
        case "interview.changed":
            return [
                trpc.interviews.pathKey(),
                trpc.projects.get.queryKey({ id: event.projectId }),
                trpc.overview.pathKey(),
            ];
        case "research.changed":
            return [trpc.research.result.queryKey()];
        case "demo.changed":
            return [];
        case "memberships.changed":
            return [trpc.organizations.pathKey()];
    }
}

/**
 * After the user's workspaces or active workspace change: refresh everything, then run the route
 * guards again, which move them to a workspace they belong to, or to onboarding. Don't navigate as
 * well: the live event for the same change calls this too, and two destinations would race.
 */
export function useSettleWorkspace() {
    const queryClient = useQueryClient();
    const router = useRouter();
    return async () => {
        await queryClient.invalidateQueries();
        await router.invalidate();
    };
}

/**
 * False from the moment the page is left. A page in the back/forward cache keeps its open stream,
 * and over HTTP/1.1 six of them use up every connection the browser allows: later requests hang.
 */
function usePageShown(onReturn: () => void) {
    const [shown, setShown] = useState(true);
    const returned = useEffectEvent(onReturn);
    useEffect(() => {
        // Synchronously: the page is frozen before a scheduled render would run.
        const hide = () => flushSync(() => setShown(false));
        const show = (event: PageTransitionEvent) => {
            if (!event.persisted) return;
            setShown(true);
            returned();
        };
        addEventListener("pagehide", hide);
        addEventListener("pageshow", show);
        return () => {
            removeEventListener("pagehide", hide);
            removeEventListener("pageshow", show);
        };
    }, []);
    return shown;
}

/** One stream per tab for everything that changes for the signed-in user. */
export function useLiveUpdates() {
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const settleWorkspace = useSettleWorkspace();
    const shown = usePageShown(() => void settleWorkspace());
    const subscription = useSubscription(
        trpc.live.events.subscriptionOptions(undefined, {
            enabled: shown,
            onData: (event) => {
                if (event.type === "memberships.changed" || event.type === "demo.changed")
                    return void settleWorkspace();
                for (const queryKey of staleKeysFor(trpc, event)) {
                    void queryClient.invalidateQueries({ queryKey });
                }
            },
        }),
    );
    return { connected: subscription.status === "pending" };
}
