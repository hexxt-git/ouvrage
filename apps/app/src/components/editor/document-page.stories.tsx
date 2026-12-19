import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell } from "@/components/shell/app-shell";
import { documentHandlers, sampleQuestions, withAnswer, withOffers } from "@/test/documents";
import { RICH_DOCUMENT } from "@/test/rich-document";
import { LOADING, ME, withApp } from "@/test/stories";
import { DocumentPage } from "./document-page";
import { type DocumentView } from "./document-view";

const PATH = "/projects/kora/documents/kora-oran";

function Page({ version }: { version?: string }) {
    const [view, setView] = useState<DocumentView>({ version });
    return (
        <AppShell me={ME}>
            <DocumentPage id="kora-oran" view={view} onViewChange={setView} />
        </AppShell>
    );
}

const meta: Meta = { title: "Pages/Document", parameters: { bare: true } };
export default meta;

const changes = documentHandlers({ change: withAnswer("Give every deadline a date") });

export const Writing: StoryObj = { decorators: [withApp(PATH)], render: () => <Page /> };
export const Everything: StoryObj = {
    name: "One of everything",
    decorators: [
        withApp(
            PATH,
            documentHandlers({
                change: (document) => ({ ...document, markdown: RICH_DOCUMENT, issues: [] }),
            }),
        ),
    ],
    render: () => <Page />,
};
export const Changes: StoryObj = {
    name: "Proposed changes",
    decorators: [withApp(PATH, changes)],
    render: () => <Page />,
};
export const Offers: StoryObj = {
    name: "Comparison and buttons",
    decorators: [withApp(PATH, documentHandlers({ change: withOffers }))],
    render: () => <Page />,
};
export const Questions: StoryObj = {
    name: "Open questions",
    decorators: [
        withApp(
            PATH,
            documentHandlers({
                questions: sampleQuestions(),
                change: (document) => ({
                    ...document,
                    issues: [],
                    messages: [
                        {
                            id: "p1",
                            from: "person",
                            text: "What is missing in this document?",
                            quote: null,
                            edits: [],
                        },
                        {
                            id: "a1",
                            from: "assistant",
                            text: "The payment terms and the time allowed for repairs aren't settled.",
                            quote: null,
                            edits: [],
                            asked: ["When is the contractor paid?", "How fast are repairs made?"],
                        },
                    ],
                }),
            }),
        ),
    ],
    render: () => <Page />,
};
export const Checking: StoryObj = {
    name: "Being checked",
    decorators: [
        withApp(PATH, documentHandlers({ change: (document) => ({ ...document, review: "reading" }) })),
    ],
    render: () => <Page />,
};
export const Versions: StoryObj = {
    name: "Version history",
    decorators: [withApp(PATH)],
    render: () => <Page version="v4" />,
};
export const Approved: StoryObj = {
    decorators: [
        withApp(
            PATH,
            documentHandlers({ change: (document) => ({ ...document, status: "approved", issues: [] }) }),
        ),
    ],
    render: () => <Page />,
};
export const Loading: StoryObj = { decorators: [withApp(PATH, LOADING)], render: () => <Page /> };
