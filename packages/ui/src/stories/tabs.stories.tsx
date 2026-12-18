import type { Meta, StoryObj } from "@storybook/react-vite";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../components/tabs";

const meta: Meta = { title: "Components/Tabs" };
export default meta;

export const All: StoryObj = {
    name: "Tabs",
    render: () => (
        <div className="max-w-160 overflow-hidden rounded-panel border border-line">
            <Tabs defaultValue="issues">
                <TabsList aria-label="Show">
                    <TabsTab value="issues">Open issues</TabsTab>
                    <TabsTab value="projects">Running projects</TabsTab>
                    <TabsTab value="archive" disabled className="data-disabled:opacity-50">
                        Archived
                    </TabsTab>
                </TabsList>
                <TabsPanel value="issues" className="p-5.5">
                    What the review found.
                </TabsPanel>
                <TabsPanel value="projects" className="p-5.5">
                    Work under way.
                </TabsPanel>
            </Tabs>
        </div>
    ),
};
