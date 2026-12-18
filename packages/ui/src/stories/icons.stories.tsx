import type { Meta, StoryObj } from "@storybook/react-vite";
import { Icon, ICON_NAMES } from "../components/icon";

const meta: Meta = { title: "Foundations/Icons" };
export default meta;

/** Every icon, enlarged to check its edges and at the size the interface uses. */
export const Icons: StoryObj = {
    render: () => (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-4">
            {ICON_NAMES.map((name) => (
                <div
                    key={name}
                    className="flex flex-col items-center gap-4 rounded-card border border-edge p-5"
                >
                    <Icon name={name} className="size-18" />
                    <div className="flex items-center gap-2">
                        <Icon name={name} />
                        <span className="font-display text-help font-medium text-ink-soft">{name}</span>
                    </div>
                </div>
            ))}
        </div>
    ),
};
