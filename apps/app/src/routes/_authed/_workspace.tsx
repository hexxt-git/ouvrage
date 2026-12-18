import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { AppShell, AppShellSkeleton } from "@/components/shell/app-shell";
import { authClient, unwrap } from "@/libs/auth-client";

export const Route = createFileRoute("/_authed/_workspace")({
    beforeLoad: async ({ context: { queryClient, trpc } }) => {
        // Not ensureQueryData: it returns an invalidated answer when no component observes the query.
        const mine = await queryClient.fetchQuery(trpc.organizations.mine.queryOptions());
        if (!mine.memberships.length) throw redirect({ to: "/onboarding" });
        const active = mine.memberships.find((m) => m.organizationId === mine.activeOrganizationId);
        if (active) return { membership: active };
        // A new session, or the active workspace was left or deleted: settle on the first one.
        const [first] = mine.memberships;
        await unwrap(authClient.organization.setActive({ organizationId: first!.organizationId }));
        await queryClient.invalidateQueries();
        return { membership: first! };
    },
    pendingMs: 150,
    pendingComponent: AppShellSkeleton,
    component: WorkspaceLayout,
});

function WorkspaceLayout() {
    const { me } = Route.useRouteContext();
    return (
        <AppShell me={me}>
            <Outlet />
        </AppShell>
    );
}
