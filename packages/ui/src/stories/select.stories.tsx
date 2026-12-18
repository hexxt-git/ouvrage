import type { Meta, StoryObj } from "@storybook/react-vite";
import { Icon } from "../components/icon";
import {
    Select,
    SelectContent,
    SelectIconTrigger,
    SelectItem,
    SelectItemIcon,
    SelectTrigger,
    SelectValue,
} from "../components/select";

const meta: Meta = { title: "Components/Select" };
export default meta;

const types = (
    <SelectContent sideOffset={6}>
        <SelectItem value="prd">Product requirements</SelectItem>
        <SelectItem value="brd">Business requirements</SelectItem>
        <SelectItem value="frd" disabled>
            Functional requirements
        </SelectItem>
    </SelectContent>
);

export const All: StoryObj = {
    name: "Select",
    render: () => (
        <div className="flex max-w-80 flex-col items-start gap-6">
            <Select defaultValue="prd">
                <SelectTrigger aria-label="Document type">
                    <SelectValue />
                </SelectTrigger>
                {types}
            </Select>
            <Select>
                <SelectTrigger aria-label="Document type, empty">
                    <SelectValue placeholder="Choose a type" />
                </SelectTrigger>
                {types}
            </Select>
            <Select defaultValue="prd" disabled>
                <SelectTrigger aria-label="Document type, disabled">
                    <SelectValue />
                </SelectTrigger>
                {types}
            </Select>
            <Select defaultValue="light">
                <SelectIconTrigger aria-label="Theme" />
                <SelectContent sideOffset={6}>
                    <SelectItem value="light">
                        <SelectItemIcon>
                            <Icon name="sun" />
                        </SelectItemIcon>
                        Light
                    </SelectItem>
                    <SelectItem value="dark">
                        <SelectItemIcon>
                            <Icon name="moon" />
                        </SelectItemIcon>
                        Dark
                    </SelectItem>
                </SelectContent>
            </Select>
        </div>
    ),
};
