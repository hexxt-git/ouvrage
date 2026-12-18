import type { Meta, StoryObj } from "@storybook/react-vite";
import { ChoiceCheckbox, ChoiceCheckboxGroup, ChoiceRadio, ChoiceRadioGroup } from "../components/choice";
import { Icon } from "../components/icon";
import { SegmentedControl, SegmentedControlItem } from "../components/segmented-control";

const meta: Meta = { title: "Components/Choice" };
export default meta;

export const All: StoryObj = {
    name: "Choice",
    render: () => (
        <div className="flex flex-col items-start gap-8">
            <ChoiceRadioGroup aria-label="Team size, pick one" defaultValue="11–50">
                <ChoiceRadio value="1–10" icon="people">
                    1–10
                </ChoiceRadio>
                <ChoiceRadio value="11–50" icon="people">
                    11–50
                </ChoiceRadio>
                <ChoiceRadio value="51–200" icon="people" disabled>
                    51–200
                </ChoiceRadio>
            </ChoiceRadioGroup>
            <ChoiceCheckboxGroup aria-label="Industries, pick several" defaultValue={["Energy", "Health"]}>
                {["Energy", "Health", "Telecom"].map((name) => (
                    <ChoiceCheckbox key={name} value={name} icon="building">
                        {name}
                    </ChoiceCheckbox>
                ))}
            </ChoiceCheckboxGroup>
            <SegmentedControl aria-label="Theme" defaultValue="light">
                <SegmentedControlItem value="light" aria-label="Light">
                    <Icon name="sun" />
                </SegmentedControlItem>
                <SegmentedControlItem value="dark" aria-label="Dark">
                    <Icon name="moon" />
                </SegmentedControlItem>
                <SegmentedControlItem value="system" aria-label="System">
                    <Icon name="monitor" />
                </SegmentedControlItem>
            </SegmentedControl>
        </div>
    ),
};
