import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { PersonCard } from "@ouvrage/ui/person-card";
import { PreviewProvider } from "@/components/common/preview";
import { AppToaster } from "@/components/shell/app-toaster";
import type { Trpc } from "@/trpc";

export type RouterContext = {
    queryClient: QueryClient;
    trpc: Trpc;
};

export const Route = createRootRouteWithContext<RouterContext>()({
    component: () => (
        <>
            <PreviewProvider>
                <Outlet />
            </PreviewProvider>
            <AppToaster />
            <PersonCard />
        </>
    ),
});
