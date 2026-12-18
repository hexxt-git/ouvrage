import { createFileRoute, redirect as redirectTo } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { toast } from "@ouvrage/ui/toast";
import { AuthPage } from "@/components/auth/auth-page";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { validateAuthSearch } from "@/libs/redirect";
import { requireSignedOut } from "@/libs/signed-out";

export const Route = createFileRoute("/reset-password")({
    validateSearch: validateAuthSearch,
    beforeLoad: async ({ context, search }) => {
        await requireSignedOut({ context, search });
        if (!search.email) throw redirectTo({ to: "/forgot-password" });
    },
    component: ResetPasswordRoute,
});

function ResetPasswordRoute() {
    const { t } = useTranslation();
    const navigate = Route.useNavigate();
    const { email, redirect } = Route.useSearch();
    return (
        <AuthPage>
            <ResetPasswordForm
                email={email!}
                onDone={async () => {
                    toast.success(t("auth.resetDone"));
                    await navigate({ to: "/sign-in", search: { email, redirect }, replace: true });
                }}
                onBack={() => void navigate({ to: "/sign-in", search: { email, redirect } })}
            />
        </AuthPage>
    );
}
