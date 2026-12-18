import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../components/button";
import { Icon } from "../components/icon";

const meta: Meta = { title: "Components/Button" };
export default meta;

const ON_SURFACE = ["primary", "outline", "ghost", "danger"] as const;

export const All: StoryObj = {
    name: "Button",
    render: () => (
        <div className="flex flex-col items-start gap-6">
            <div className="flex flex-wrap gap-4">
                {ON_SURFACE.map((variant) => (
                    <Button key={variant} variant={variant}>
                        {variant}
                    </Button>
                ))}
            </div>
            <div className="flex flex-wrap gap-4">
                {ON_SURFACE.map((variant) => (
                    <Button key={variant} variant={variant} disabled>
                        {variant}
                    </Button>
                ))}
            </div>
            <div className="flex flex-wrap items-center gap-4">
                <Button size="lg">Large</Button>
                <Button>
                    <Icon name="add" />
                    With icon
                </Button>
                <Button variant="ghost" aria-label="More" className="size-9.5 px-0">
                    <Icon name="more" />
                </Button>
            </div>
            {/* On white it disappears. */}
            <div className="rounded-card bg-ground p-6">
                <Button variant="secondary">secondary, tinted grounds only</Button>
            </div>
        </div>
    ),
};
