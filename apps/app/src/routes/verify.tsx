import { createFileRoute, redirect as redirectTo } from "@tanstack/react-router";
import { AuthPage } from "@/components/auth/auth-page";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";
import { validateAuthSearch } from "@/libs/redirect";
import { requireSignedOut } from "@/libs/signed-out";

export const Route = createFileRoute("/verify")({
    validateSearch: validateAuthSearch,
    beforeLoad: async ({ context, search }) => {
        await requireSignedOut({ context, search });
        if (!search.email) throw redirectTo({ to: "/sign-in" });
    },
    component: VerifyRoute,
});

function VerifyRoute() {
    const navigate = Route.useNavigate();
    const { queryClient } = Route.useRouteContext();
    const { email, redirect } = Route.useSearch();
    return (
        <AuthPage>
            <VerifyEmailForm
                email={email!}
                onVerified={async () => {
                    await queryClient.invalidateQueries();
                    await navigate({ to: redirect ?? "/", replace: true });
                }}
                onBack={() => void navigate({ to: "/sign-in", search: { redirect } })}
            />
        </AuthPage>
    );
}
