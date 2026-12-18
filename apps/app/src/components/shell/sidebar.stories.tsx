import type { Meta, StoryObj } from "@storybook/react-vite";
import { ME, withApp } from "@/test/stories";
import { Sidebar as AppSidebar } from "./sidebar";

const meta: Meta = {
    title: "App/Sidebar",
    parameters: { bare: true },
    decorators: [withApp("/projects")],
};
export default meta;

/** The navigation and, at its foot, the account menu. */
export const Sidebar: StoryObj = {
    render: () => (
        <div className="flex h-dvh bg-ground p-2.5">
            <AppSidebar me={ME} />
        </div>
    ),
};
