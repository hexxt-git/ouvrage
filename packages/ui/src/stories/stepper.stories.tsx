import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Stepper } from "../components/stepper";

const meta: Meta = { title: "Components/Stepper" };
export default meta;

function Steps() {
    const [step, setStep] = useState(1);
    return (
        <div className="w-110 rounded-panel bg-surface p-6">
            <Stepper
                aria-label="Steps"
                steps={["Project", "Documents", "Team"]}
                current={step}
                onStepSelect={setStep}
            />
        </div>
    );
}

export const All: StoryObj = { name: "Stepper", render: () => <Steps /> };
