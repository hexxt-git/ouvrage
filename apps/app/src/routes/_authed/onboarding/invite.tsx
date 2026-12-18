import { createFileRoute, redirect } from "@tanstack/react-router";
import { InviteStep } from "@/components/onboarding/invite-step";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";

export const Route = createFileRoute("/_authed/onboarding/invite")({
    loader: async ({ context: { queryClient, trpc } }) => {
        const current = await queryClient
            .fetchQuery(trpc.organizations.current.queryOptions())
            .catch(() => null);
        if (current?.role !== "admin") throw redirect({ to: "/" });
        return { workspace: current.name };
    },
    component: OnboardingInviteRoute,
});

function OnboardingInviteRoute() {
    const navigate = Route.useNavigate();
    const { workspace } = Route.useLoaderData();
    return (
        <OnboardingShell>
            <InviteStep workspace={workspace} onDone={() => void navigate({ to: "/", replace: true })} />
        </OnboardingShell>
    );
}
