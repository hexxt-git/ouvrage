import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { withApp } from "@/test/stories";
import { InviteStep } from "./invite-step";
import { OnboardingFlow, type Step } from "./onboarding-flow";
import { OnboardingShell } from "./onboarding-shell";

const meta: Meta = {
    title: "Pages/Onboarding",
    parameters: { bare: true },
    decorators: [withApp()],
};
export default meta;

const invite = <InviteStep workspace="Atlas Énergie" onDone={() => {}} />;

function Flow() {
    const [step, setStep] = useState<Step>("workspace");
    const [created, setCreated] = useState(false);
    return (
        <OnboardingShell>
            {created ? (
                invite
            ) : (
                <OnboardingFlow step={step} onStep={setStep} onCreated={() => setCreated(true)} />
            )}
        </OnboardingShell>
    );
}

/** Answer each step to reach the next, through to the invitations. Nothing is saved. */
export const Questions: StoryObj = { render: () => <Flow /> };

export const InviteTeammates: StoryObj = {
    render: () => <OnboardingShell>{invite}</OnboardingShell>,
};
