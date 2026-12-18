import type { Meta, StoryObj } from "@storybook/react-vite";
import { withApp } from "@/test/stories";
import { InviteDialog } from "./invite-dialog";
import { WorkspaceSettingsDialog } from "./workspace-settings-dialog";

const meta: Meta = { title: "App/Team dialogs", decorators: [withApp()] };
export default meta;

export const TeamDialogs: StoryObj = {
    render: () => (
        <div className="flex flex-wrap gap-3">
            <WorkspaceSettingsDialog
                name="Atlas Énergie"
                demo={false}
                onDemoChange={() => {}}
                onRename={async () => null}
                onDelete={async () => null}
            />
            <InviteDialog />
        </div>
    ),
};
