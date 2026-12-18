import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "@ouvrage/ui/toast";
import { PageHeader } from "@/components/shell/page-header";
import { InviteDialog } from "@/components/team/invite-dialog";
import { TeamTable } from "@/components/team/team-table";
import { validateTeamView } from "@/components/team/team-view";
import { WorkspaceSettingsDialog } from "@/components/team/workspace-settings-dialog";
import { authClient, type AuthError } from "@/libs/auth-client";
import { errorMessage } from "@/libs/errors";
import { useSettleWorkspace } from "@/libs/live";
import { useTRPC } from "@/trpc";

export const Route = createFileRoute("/_authed/_workspace/team")({
    validateSearch: validateTeamView,
    component: TeamRoute,
});

function TeamRoute() {
    const { t } = useTranslation();
    const { me } = Route.useRouteContext();
    const view = Route.useSearch();
    const navigate = Route.useNavigate();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const settleWorkspace = useSettleWorkspace();
    const team = useQuery(trpc.organizations.team.queryOptions());
    const current = useQuery(trpc.organizations.current.queryOptions());
    const setDemo = useMutation(
        trpc.organizations.setDemo.mutationOptions({
            onSuccess: () => settleWorkspace(),
            onError: (error) => toast.error(t("common.failed", { message: error.message })),
        }),
    );
    const isAdmin = current.data?.role === "admin";
    const workspace = current.data?.name ?? "";

    const refresh = () => queryClient.invalidateQueries({ queryKey: trpc.organizations.pathKey() });

    async function perform(
        action: Promise<{ error: AuthError | null }>,
        done: string,
        values: Record<string, string> = {},
    ) {
        const { error } = await action;
        if (error) toast.error(errorMessage(t, error, values));
        else toast.success(done);
        await refresh();
    }

    return (
        <>
            <PageHeader
                title={t("team.title")}
                subtitle={t("team.subtitle")}
                actions={
                    isAdmin && (
                        <>
                            <WorkspaceSettingsDialog
                                name={workspace}
                                demo={setDemo.isPending ? setDemo.variables.demo : !!current.data?.demo}
                                onDemoChange={(demo) => setDemo.mutate({ demo })}
                                onRename={async (name) => {
                                    const { error } = await authClient.organization.update({
                                        data: { name },
                                    });
                                    await refresh();
                                    if (error) return errorMessage(t, error);
                                    toast.success(t("team.renamed"));
                                    return null;
                                }}
                                onDelete={async () => {
                                    const { error } = await authClient.organization.delete({
                                        organizationId: current.data!.id,
                                    });
                                    if (error) return errorMessage(t, error);
                                    toast.success(t("team.deleted", { workspace }));
                                    await settleWorkspace();
                                    return null;
                                }}
                            />
                            <InviteDialog onSent={() => void refresh()} />
                        </>
                    )
                }
            />
            <TeamTable
                state={team.data ? "ready" : team.isError ? "failed" : "loading"}
                members={team.data?.members ?? []}
                invitations={team.data?.invitations ?? []}
                meId={me.id}
                isAdmin={isAdmin}
                workspace={workspace}
                view={view}
                onViewChange={(search) => void navigate({ search, replace: true, resetScroll: false })}
                actions={{
                    setRole: async (member, role) =>
                        perform(
                            authClient.organization.updateMemberRole({ memberId: member.id, role }),
                            t(role === "admin" ? "team.nowAdmin" : "team.nowMember", {
                                name: member.name,
                            }),
                        ),
                    remove: async (member) =>
                        perform(
                            authClient.organization.removeMember({ memberIdOrEmail: member.id }),
                            t("team.removed", { name: member.name }),
                        ),
                    leave: async () => {
                        const { error } = await authClient.organization.leave({
                            organizationId: current.data!.id,
                        });
                        if (error) return void toast.error(errorMessage(t, error));
                        toast.success(t("team.youLeft", { workspace }));
                        await settleWorkspace();
                    },
                    resend: async (invitation) =>
                        perform(
                            authClient.organization.inviteMember({
                                email: invitation.email,
                                role: invitation.role,
                                resend: true,
                            }),
                            t("team.resent", { email: invitation.email }),
                            { email: invitation.email },
                        ),
                    revoke: async (invitation) =>
                        perform(
                            authClient.organization.cancelInvitation({ invitationId: invitation.id }),
                            t("team.revoked", { email: invitation.email }),
                        ),
                }}
            />
        </>
    );
}
