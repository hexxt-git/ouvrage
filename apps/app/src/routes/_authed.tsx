import { createFileRoute, Outlet, redirect, useLocation, useRouter } from "@tanstack/react-router";
import { TRPCClientError } from "@trpc/client";
import { useTranslation } from "react-i18next";
import { Button } from "@ouvrage/ui/button";
import { AppShellSkeleton } from "@/components/shell/app-shell";
import { useLiveUpdates } from "@/libs/live";

export const Route = createFileRoute("/_authed")({
    beforeLoad: async ({ context: { queryClient, trpc }, location }) => {
        const me = await queryClient.fetchQuery(trpc.me.queryOptions()).catch((error: unknown) => {
            if (error instanceof TRPCClientError && error.data?.code === "UNAUTHORIZED") return null;
            throw error;
        });
        if (!me) throw redirect({ to: "/sign-in", search: { redirect: location.href } });
        return { me };
    },
    // Soon enough to say the app is opening, late enough not to flash when it opens at once.
    pendingMs: 150,
    pendingComponent: Opening,
    errorComponent: Unreached,
    component: AuthedLayout,
});

function Unreached() {
    const { t } = useTranslation();
    const router = useRouter();
    return (
        <main className="flex h-dvh flex-col items-center justify-center gap-4 bg-surface p-6 text-center">
            <p role="alert" className="font-display text-body font-medium text-ink">
                {t("common.unreached")}
            </p>
            <Button onClick={() => void router.invalidate()}>{t("common.retry")}</Button>
        </main>
    );
}

function Opening() {
    const { pathname } = useLocation();
    return pathname.startsWith("/onboarding") ? null : <AppShellSkeleton />;
}

function AuthedLayout() {
    useLiveUpdates();
    return <Outlet />;
}
