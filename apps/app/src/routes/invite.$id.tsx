import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { useTranslation } from "react-i18next";
import { AuthPage } from "@/components/auth/auth-page";
import { InviteSkeleton } from "@/components/invite/invite-skeleton";
import { InviteView } from "@/components/invite/invite-view";
import { authClient } from "@/libs/auth-client";
import { errorMessage } from "@/libs/errors";
import { useTRPC } from "@/trpc";

export const Route = createFileRoute("/invite/$id")({
    component: InviteRoute,
});

function InviteRoute() {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const navigate = Route.useNavigate();
    const { id } = Route.useParams();
    const invitation = useQuery(trpc.invitations.get.queryOptions({ id }, { retry: false }));
    const join = useMutation(trpc.invitations.join.mutationOptions());
    // Signed out is a normal state here, so the session is read without tRPC's sign-in redirect.
    const session = useQuery({
        queryKey: ["auth", "session"],
        queryFn: async () => (await authClient.getSession()).data ?? null,
    });

    const enter = async () => {
        await queryClient.invalidateQueries();
        await navigate({ to: "/", replace: true });
    };
    const here = `/invite/${encodeURIComponent(id)}`;

    if (invitation.isPending || session.isPending) {
        return (
            <AuthPage page="loading">
                <InviteSkeleton />
            </AuthPage>
        );
    }

    const missing =
        invitation.error instanceof TRPCClientError && invitation.error.data?.code === "NOT_FOUND";
    return (
        <AuthPage page="invitation">
            <InviteView
                invitation={missing || !invitation.data ? null : invitation.data}
                signedInAs={session.data?.user.email ?? null}
                onJoin={async ({ name, password }) => {
                    try {
                        const { email } = await join.mutateAsync({ id, name, password });
                        const signedIn = await authClient.signIn.email({ email, password });
                        if (signedIn.error) return errorMessage(t, signedIn.error);
                        await enter();
                        return null;
                    } catch (error) {
                        return errorMessage(t, error);
                    }
                }}
                onAccept={async () => {
                    const result = await authClient.organization.acceptInvitation({ invitationId: id });
                    if (result.error) return errorMessage(t, result.error);
                    await authClient.organization.setActive({
                        organizationId: result.data.invitation.organizationId,
                    });
                    await enter();
                    return null;
                }}
                onDecline={async () => {
                    const result = await authClient.organization.rejectInvitation({ invitationId: id });
                    if (result.error) return errorMessage(t, result.error);
                    await invitation.refetch();
                    return null;
                }}
                onSignIn={() =>
                    void navigate({
                        to: "/sign-in",
                        search: { email: invitation.data?.email, redirect: here },
                    })
                }
                onSwitchAccount={async () => {
                    await authClient.signOut();
                    // Nobody to log in as yet: this page, signed out, is where they set their password.
                    if (!invitation.data?.hasAccount) return queryClient.resetQueries();
                    queryClient.clear();
                    await navigate({
                        to: "/sign-in",
                        search: { email: invitation.data?.email, redirect: here },
                    });
                }}
                onGoToApp={() => void navigate({ to: "/" })}
            />
        </AuthPage>
    );
}
