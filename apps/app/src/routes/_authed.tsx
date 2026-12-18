import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { AppHeader } from "@/components/app-header";
import { useLiveUpdates } from "@/libs/live";

export const Route = createFileRoute("/_authed")({
    beforeLoad: async ({ context: { queryClient, trpc } }) => {
        const me = await queryClient.ensureQueryData(trpc.me.queryOptions()).catch(() => null);
        if (!me) throw redirect({ to: "/sign-in" });
        return { me };
    },
    component: AuthedLayout,
});

function AuthedLayout() {
    const { me } = Route.useRouteContext();
    const { connected } = useLiveUpdates();
    return (
        <div className="min-h-dvh">
            <AppHeader name={me.name} live={connected} />
            <main className="mx-auto w-full max-w-5xl px-4 py-8">
                <Outlet />
            </main>
        </div>
    );
}
