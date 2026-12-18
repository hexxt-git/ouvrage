import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../components/button";
import { toast } from "../components/toast";

const meta: Meta = { title: "Components/Toast" };
export default meta;

/** The preview holds the toaster itself, like the app's root. */
export const All: StoryObj = {
    name: "Toast",
    render: () => (
        <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => toast.success("Invitation sent to amina@example.com")}>
                Success
            </Button>
            <Button
                variant="outline"
                onClick={() =>
                    toast.error("2 of 5 invitations were not sent", {
                        description: "The list says what went wrong.",
                    })
                }
            >
                Error
            </Button>
            <Button variant="outline" onClick={() => toast("A new version is available")}>
                Neutral
            </Button>
            <Button
                variant="outline"
                onClick={() => toast("Project archived", { action: { label: "Undo" } })}
            >
                With an action
            </Button>
        </div>
    ),
};
