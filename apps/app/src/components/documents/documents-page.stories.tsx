import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell } from "@/components/shell/app-shell";
import { LOADING, ME, withApp } from "@/test/stories";
import { DocumentsPage } from "./documents-page";
import type { DocumentsView } from "./documents-view";

function Page() {
    const [view, setView] = useState<DocumentsView>({});
    return (
        <AppShell me={ME}>
            <DocumentsPage view={view} onViewChange={setView} />
        </AppShell>
    );
}

const meta: Meta = { title: "Pages/Documents", parameters: { bare: true }, render: () => <Page /> };
export default meta;

export const Default: StoryObj = { name: "Documents", decorators: [withApp("/documents")] };
export const Loading: StoryObj = { decorators: [withApp("/documents", LOADING)] };
export const None: StoryObj = {
    decorators: [withApp("/documents", { "documents.list": () => ({ entries: [], next: null, total: 0 }) })],
};
