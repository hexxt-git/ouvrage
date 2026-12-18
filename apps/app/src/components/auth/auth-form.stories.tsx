import type { Meta, StoryObj } from "@storybook/react-vite";
import { AuthForm } from "./auth-form";

const meta: Meta<typeof AuthForm> = {
    title: "App/Auth/Sign in",
    component: AuthForm,
    args: { onSignedIn: () => {} },
    parameters: { layout: "centered" },
};
export default meta;

export const SignIn: StoryObj<typeof AuthForm> = {};
