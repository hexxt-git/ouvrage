import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/auth/auth-page";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { validateAuthSearch } from "@/libs/redirect";
import { requireSignedOut } from "@/libs/signed-out";

export const Route = createFileRoute("/sign-up")({
    validateSearch: validateAuthSearch,
    beforeLoad: requireSignedOut,
    component: SignUpRoute,
});

function SignUpRoute() {
    const navigate = Route.useNavigate();
    const { redirect, email } = Route.useSearch();
    return (
        <AuthPage>
            <SignUpForm
                defaultEmail={email}
                onSignedUp={(address) => navigate({ to: "/verify", search: { email: address, redirect } })}
                onSignIn={(address) =>
                    void navigate({ to: "/sign-in", search: { email: address || undefined, redirect } })
                }
            />
        </AuthPage>
    );
}
