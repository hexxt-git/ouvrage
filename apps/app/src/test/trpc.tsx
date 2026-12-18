import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, TRPCClientError, type TRPCLink } from "@trpc/client";
import { observable } from "@trpc/server/observable";
import type { AppRouter } from "@ouvrage/api";
import { TRPCProvider } from "@/trpc";

export type Call = { path: string; input: unknown };

const isStream = (answer: unknown): answer is AsyncIterable<unknown> =>
    typeof answer === "object" && answer !== null && Symbol.asyncIterator in answer;

/**
 * A tRPC client that answers from `handlers` and records every call; nothing reaches a server. A handler
 * that returns an async generator answers a subscription.
 */
export function testTrpc(handlers: Record<string, (input: unknown) => unknown>) {
    const calls: Call[] = [];
    const link: TRPCLink<AppRouter> =
        () =>
        ({ op }) =>
            observable((observer) => {
                calls.push({ path: op.path, input: op.input });
                const handler = handlers[op.path];
                let stopped = false;
                const next = (data: unknown) => observer.next({ result: { type: "data", data } });
                Promise.resolve()
                    .then(() => {
                        if (!handler) throw new Error(`no handler for ${op.path}`);
                        return handler(op.input);
                    })
                    .then(async (data) => {
                        if (isStream(data))
                            for await (const item of data) {
                                if (stopped) return;
                                next(item);
                            }
                        else next(data);
                        observer.complete();
                    })
                    .catch((error: Error) => observer.error(TRPCClientError.from(error)));
                return () => void (stopped = true);
            });
    const client = createTRPCClient<AppRouter>({ links: [link] });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
            <TRPCProvider trpcClient={client} queryClient={queryClient}>
                {children}
            </TRPCProvider>
        </QueryClientProvider>
    );
    return { calls, wrapper, queryClient, link };
}
