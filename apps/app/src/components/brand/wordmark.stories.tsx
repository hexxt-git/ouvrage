import type { Meta, StoryObj } from "@storybook/react-vite";
import { Wordmark as Mark } from "./wordmark";

const meta: Meta = { title: "App/Wordmark", parameters: { bare: true } };
export default meta;

/** Remount the story to see the letters rise again. */
export const Wordmark: StoryObj = {
    render: () => (
        <div className="min-h-dvh bg-ground p-8">
            <Mark animated />
        </div>
    ),
};
