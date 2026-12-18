import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { AppShellSkeleton } from "@/components/shell/app-shell";
import { useLiveUpdates } from "@/libs/live";

export const Route = createFileRoute("/_authed")({
    beforeLoad: async ({ context: { queryClient, trpc }, location }) => {
        const me = await queryClient.fetchQuery(trpc.me.queryOptions()).catch(() => null);
        if (!me) throw redirect({ to: "/sign-in", search: { redirect: location.href } });
        return { me };
    },
    // Soon enough to say the app is opening, late enough not to flash when it opens at once.
    pendingMs: 150,
    pendingComponent: Opening,
    component: AuthedLayout,
});

function Opening() {
    const { pathname } = useLocation();
    return pathname.startsWith("/onboarding") ? null : <AppShellSkeleton />;
}

function AuthedLayout() {
    useLiveUpdates();
    return <Outlet />;
}
