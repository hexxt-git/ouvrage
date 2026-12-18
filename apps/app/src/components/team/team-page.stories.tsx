import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useTranslation } from "react-i18next";
import { AppShell } from "@/components/shell/app-shell";
import { PageHeader } from "@/components/shell/page-header";
import { INVITATIONS, ME, MEMBERS, withApp } from "@/test/stories";
import { InviteDialog } from "./invite-dialog";
import { TeamTable, type TeamActions } from "./team-table";
import type { TeamView } from "./team-view";
import { WorkspaceSettingsDialog } from "./workspace-settings-dialog";

const WORKSPACE = "Atlas Énergie";
const nothing = async () => {};
const ACTIONS: TeamActions = {
    setRole: nothing,
    remove: nothing,
    leave: nothing,
    resend: nothing,
    revoke: nothing,
};

function TeamPage({
    isAdmin,
    empty = false,
    loading = false,
}: {
    isAdmin: boolean;
    empty?: boolean;
    loading?: boolean;
}) {
    const { t } = useTranslation();
    const [view, setView] = useState<TeamView>({});
    return (
        <AppShell me={ME}>
            <PageHeader
                title={t("team.title")}
                subtitle={t("team.subtitle")}
                actions={
                    isAdmin && (
                        <>
                            <WorkspaceSettingsDialog
                                name={WORKSPACE}
                                demo={false}
                                onDemoChange={() => {}}
                                onRename={async () => null}
                                onDelete={async () => null}
                            />
                            <InviteDialog />
                        </>
                    )
                }
            />
            <TeamTable
                state={loading ? "loading" : "ready"}
                members={loading ? [] : empty ? MEMBERS.slice(0, 1) : MEMBERS}
                invitations={isAdmin && !empty && !loading ? INVITATIONS : []}
                meId={ME.id}
                isAdmin={isAdmin}
                workspace={WORKSPACE}
                actions={ACTIONS}
                view={view}
                onViewChange={setView}
            />
        </AppShell>
    );
}

const meta: Meta<typeof TeamPage> = {
    title: "Pages/Team",
    component: TeamPage,
    parameters: { bare: true },
    decorators: [withApp("/team")],
};
export default meta;
type Story = StoryObj<typeof TeamPage>;

export const AsAdmin: Story = { args: { isAdmin: true } };
/** A member can only leave. */
export const AsMember: Story = { args: { isAdmin: false } };
export const JustYou: Story = { args: { isAdmin: true, empty: true } };
export const Loading: Story = { args: { isAdmin: true, loading: true } };
