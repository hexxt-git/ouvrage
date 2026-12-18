import { createTRPCClient, httpBatchLink, httpSubscriptionLink, splitLink } from "@trpc/client";
import { createTRPCContext, type TRPCOptionsProxy } from "@trpc/tanstack-react-query";
import superjson from "superjson";
import type { AppRouter } from "@ouvrage/api";
import { TRPC_BASE_PATH } from "@ouvrage/shared";

const url = TRPC_BASE_PATH;

export const trpcClient = createTRPCClient<AppRouter>({
    links: [
        splitLink({
            // Subscriptions are a long-lived GET (server-sent events), which cannot be batched.
            condition: (op) => op.type === "subscription",
            true: httpSubscriptionLink({ url, transformer: superjson }),
            false: httpBatchLink({ url, transformer: superjson }),
        }),
    ],
});

export const { TRPCProvider, useTRPC, useTRPCClient } = createTRPCContext<AppRouter>();

export type Trpc = TRPCOptionsProxy<AppRouter>;
