import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/auth/auth-page";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { validateAuthSearch } from "@/libs/redirect";

export const Route = createFileRoute("/forgot-password")({
    validateSearch: validateAuthSearch,
    component: ForgotPasswordRoute,
});

function ForgotPasswordRoute() {
    const navigate = Route.useNavigate();
    const { email, redirect } = Route.useSearch();
    return (
        <AuthPage>
            <ForgotPasswordForm
                defaultEmail={email}
                onSent={(address) =>
                    navigate({ to: "/reset-password", search: { email: address, redirect } })
                }
                onBack={() => void navigate({ to: "/sign-in", search: { email, redirect } })}
            />
        </AuthPage>
    );
}
