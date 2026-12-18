import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AuthPage } from "@/components/auth/auth-page";
import { withApp } from "@/test/stories";
import { InviteView, type InviteDetails } from "./invite-view";

const invitation: InviteDetails = {
    id: "inv_1",
    email: "karim@example.com",
    role: "member",
    status: "pending",
    expired: false,
    organizationName: "Atlas Énergie",
    inviterName: "Amina Haddad",
    hasAccount: false,
};

const meta: Meta<typeof InviteView> = {
    title: "Pages/Invitation",
    component: InviteView,
    parameters: { bare: true },
    decorators: [
        (Story) => (
            <AuthPage>
                <Story />
            </AuthPage>
        ),
        withApp(),
    ],
    args: {
        invitation,
        signedInAs: null,
        onJoin: async () => null,
        onAccept: async () => null,
        onDecline: async () => null,
        onSignIn: fn(),
        onSwitchAccount: fn(),
        onGoToApp: fn(),
    },
};
export default meta;
type Story = StoryObj<typeof InviteView>;

export const NewAccount: Story = {};
export const HasAccount: Story = { args: { invitation: { ...invitation, hasAccount: true } } };
export const SignedIn: Story = { args: { signedInAs: invitation.email } };
export const WrongAccount: Story = { args: { signedInAs: "claire@example.com" } };
export const Expired: Story = { args: { invitation: { ...invitation, expired: true } } };
