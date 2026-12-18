import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@ouvrage/ui/button";
import { OnboardingFlow, STEPS, type Step } from "@/components/onboarding/onboarding-flow";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { authClient } from "@/libs/auth-client";

export const Route = createFileRoute("/_authed/onboarding/")({
    validateSearch: (search: Record<string, unknown>): { step?: Step } => ({
        step: STEPS.find((step) => step === search.step),
    }),
    loader: async ({ context: { queryClient, trpc } }) => {
        const mine = await queryClient.fetchQuery(trpc.organizations.mine.queryOptions());
        return { hasWorkspace: mine.memberships.length > 0 };
    },
    component: OnboardingRoute,
});

function OnboardingRoute() {
    const { t } = useTranslation();
    const navigate = Route.useNavigate();
    const { me, queryClient } = Route.useRouteContext();
    const { hasWorkspace } = Route.useLoaderData();
    const { step } = Route.useSearch();

    return (
        <OnboardingShell
            action={
                hasWorkspace ? (
                    <Button variant="ghost" onClick={() => void navigate({ to: "/" })}>
                        {t("common.cancel")}
                    </Button>
                ) : (
                    <Button
                        variant="ghost"
                        title={me.email}
                        onClick={async () => {
                            await authClient.signOut();
                            queryClient.clear();
                            await navigate({ to: "/sign-in" });
                        }}
                    >
                        {t("onboarding.signOut")}
                    </Button>
                )
            }
        >
            <OnboardingFlow
                step={step}
                onStep={(next, options) => void navigate({ search: { step: next }, ...options })}
                onCreated={() => navigate({ to: "/onboarding/invite", replace: true })}
            />
        </OnboardingShell>
    );
}
