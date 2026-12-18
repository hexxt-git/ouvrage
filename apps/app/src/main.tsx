import "./i18n";
import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { TRPCClientError } from "@trpc/client";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { ThemeProvider } from "next-themes";
import type { AppRouter } from "@ouvrage/api";
import { routeTree } from "./routeTree.gen";
import { TRPCProvider, trpcClient } from "./trpc";

const SIGNED_OUT = /\/(sign-in|sign-up|verify|forgot-password|reset-password)$/;

const isUnauthorized = (error: unknown) =>
    error instanceof TRPCClientError && error.data?.code === "UNAUTHORIZED";

const queryClient = new QueryClient({
    queryCache: new QueryCache({
        onError: (error) => {
            if (!isUnauthorized(error) || SIGNED_OUT.test(router.state.location.pathname)) return;
            queryClient.clear();
            void router.navigate({ to: "/sign-in", replace: true });
        },
    }),
    defaultOptions: {
        queries: {
            staleTime: 60_000,
            retry: (failureCount, error) =>
                !(error instanceof TRPCClientError && error.data?.httpStatus < 500) && failureCount < 3,
        },
    },
});

const trpc = createTRPCOptionsProxy<AppRouter>({ client: trpcClient, queryClient });

const router = createRouter({
    routeTree,
    basepath: "/app",
    context: { queryClient, trpc },
    defaultPreload: "intent",
    scrollRestoration: true,
});

declare module "@tanstack/react-router" {
    interface Register {
        router: typeof router;
    }
}

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        {/* Its pre-paint script never runs in a client render (index.html has its own); a data type keeps React quiet. */}
        <ThemeProvider
            attribute="class"
            defaultTheme="light"
            enableSystem
            storageKey="theme"
            scriptProps={{ type: "application/json" }}
        >
            <QueryClientProvider client={queryClient}>
                <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
                    <RouterProvider router={router} />
                </TRPCProvider>
            </QueryClientProvider>
        </ThemeProvider>
    </StrictMode>,
);
