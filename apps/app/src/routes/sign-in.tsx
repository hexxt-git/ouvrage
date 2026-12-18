import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/auth/auth-form";

export const Route = createFileRoute("/sign-in")({
    component: SignInPage,
});

function SignInPage() {
    const navigate = Route.useNavigate();
    const { queryClient } = Route.useRouteContext();
    return (
        <main className="flex min-h-dvh items-center justify-center p-4">
            <AuthForm
                onSignedIn={async () => {
                    await queryClient.invalidateQueries();
                    await navigate({ to: "/documents" });
                }}
            />
        </main>
    );
}
