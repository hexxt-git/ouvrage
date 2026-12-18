import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { withApp } from "@/test/stories";
import { AuthPage } from "./auth-page";
import { ForgotPasswordForm } from "./forgot-password-form";
import { ResetPasswordForm } from "./reset-password-form";
import { SignInForm } from "./sign-in-form";
import { SignUpForm } from "./sign-up-form";
import { VerifyEmailForm } from "./verify-email-form";

const meta: Meta<typeof AuthPage> = {
    title: "Pages/Signed out",
    component: AuthPage,
    parameters: { bare: true, controls: { disable: true } },
    decorators: [withApp()],
};
export default meta;
type Story = StoryObj<typeof AuthPage>;

const EMAIL = "amina@example.com";

export const SignIn: Story = {
    args: {
        children: <SignInForm onSignedIn={fn()} onVerify={fn()} onForgotPassword={fn()} onSignUp={fn()} />,
    },
};

export const SignUp: Story = {
    args: { children: <SignUpForm onSignedUp={fn()} onSignIn={fn()} /> },
};

export const VerifyEmail: Story = {
    args: { children: <VerifyEmailForm email={EMAIL} onVerified={fn()} onBack={fn()} /> },
};

export const ForgotPassword: Story = {
    args: { children: <ForgotPasswordForm onSent={fn()} onBack={fn()} /> },
};

export const ResetPassword: Story = {
    args: { children: <ResetPasswordForm email={EMAIL} onDone={fn()} onBack={fn()} /> },
};
