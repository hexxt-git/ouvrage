import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell, AppShellSkeleton } from "@/components/shell/app-shell";
import { LOADING, ME, withApp } from "@/test/stories";
import { OverviewPage } from "./overview-page";
import type { OverviewView } from "./overview-view";

function Page() {
    const [view, setView] = useState<OverviewView>({});
    return (
        <AppShell me={ME}>
            <OverviewPage view={view} onViewChange={setView} />
        </AppShell>
    );
}

const meta: Meta = {
    title: "Pages/Overview",
    parameters: { bare: true },
};
export default meta;

export const Default: StoryObj = {
    name: "Overview",
    decorators: [withApp("/overview")],
    render: () => <Page />,
};
export const Loading: StoryObj = {
    decorators: [withApp("/overview", LOADING)],
    render: () => <Page />,
};
/** Before the session is known. */
export const Opening: StoryObj = {
    decorators: [withApp("/overview", LOADING)],
    render: () => <AppShellSkeleton />,
};
