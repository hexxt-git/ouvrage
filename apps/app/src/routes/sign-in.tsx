import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/auth/auth-page";
import { SignInForm } from "@/components/auth/sign-in-form";
import { validateAuthSearch } from "@/libs/redirect";
import { requireSignedOut } from "@/libs/signed-out";

export const Route = createFileRoute("/sign-in")({
    validateSearch: validateAuthSearch,
    beforeLoad: requireSignedOut,
    component: SignInRoute,
});

function SignInRoute() {
    const navigate = Route.useNavigate();
    const { queryClient } = Route.useRouteContext();
    const { redirect, email } = Route.useSearch();
    const search = (address: string) => ({ email: address || undefined, redirect });
    return (
        <AuthPage>
            <SignInForm
                defaultEmail={email}
                onSignedIn={async () => {
                    await queryClient.invalidateQueries();
                    await navigate({ to: redirect ?? "/", replace: true });
                }}
                onVerify={(address) => navigate({ to: "/verify", search: search(address) })}
                onForgotPassword={(address) =>
                    void navigate({ to: "/forgot-password", search: search(address) })
                }
                onSignUp={(address) => void navigate({ to: "/sign-up", search: search(address) })}
            />
        </AuthPage>
    );
}
