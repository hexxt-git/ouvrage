import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell } from "@/components/shell/app-shell";
import { knowledgeHandlers } from "@/test/knowledge";
import { LOADING, ME, withApp } from "@/test/stories";
import { EntryPage } from "./entry-page";
import { KnowledgePage } from "./knowledge-page";
import type { KnowledgeView } from "./knowledge-view";
import { NotePage } from "./note-page";
import { SourcePage } from "./source-page";

function Page({ start = {} }: { start?: KnowledgeView }) {
    const [view, setView] = useState(start);
    return (
        <AppShell me={ME}>
            <KnowledgePage view={view} onViewChange={setView} />
        </AppShell>
    );
}

function Source({ id }: { id: string }) {
    const [edit, setEdit] = useState(false);
    return (
        <AppShell me={ME}>
            <SourcePage id={id} edit={edit} onEditChange={setEdit} />
        </AppShell>
    );
}

const Entry = ({ id }: { id: string }) => (
    <AppShell me={ME}>
        <EntryPage id={id} />
    </AppShell>
);

const refuse = () => {
    throw new Error("down");
};

const meta: Meta = {
    title: "Pages/Knowledge base",
    parameters: { bare: true },
    decorators: [withApp("/knowledge")],
    render: () => <Page />,
};
export default meta;

export const Company: StoryObj = {};
export const Empty: StoryObj = { decorators: [withApp("/knowledge", knowledgeHandlers([]))] };
export const Loading: StoryObj = { decorators: [withApp("/knowledge", LOADING)] };
export const Failed: StoryObj = {
    decorators: [withApp("/knowledge", { "knowledge.sources": refuse, "knowledge.entries": refuse })],
};
export const Ouvrage: StoryObj = { render: () => <Page start={{ origin: "ouvrage" }} /> };
export const File: StoryObj = { render: () => <Source id="sample-purchasing" /> };
export const FileLoading: StoryObj = {
    name: "File, loading",
    decorators: [withApp("/knowledge", LOADING)],
    render: File.render,
};
export const FileBeingRead: StoryObj = {
    name: "File being read",
    render: () => <Source id="src-reading" />,
};
export const FileNotRead: StoryObj = {
    name: "File that couldn't be read",
    render: () => <Source id="src-failed" />,
};
export const FileInDemo: StoryObj = {
    name: "File in a demo",
    render: () => <Source id="src-unread" />,
};
export const Note: StoryObj = { render: () => <Source id="sample-words" /> };
export const NewNote: StoryObj = {
    name: "New note",
    render: () => (
        <AppShell me={ME}>
            <NotePage onDone={() => {}} />
        </AppShell>
    ),
};
export const EntryToRead: StoryObj = { name: "Entry", render: () => <Entry id="digital/hosting-data" /> };
export const EntryToCheck: StoryObj = {
    name: "Entry to have checked",
    render: () => <Entry id="building/soil-survey" />,
};
