import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleProject } from "@ouvrage/shared/samples";
import { AppShell } from "@/components/shell/app-shell";
import { LOADING, ME, withApp } from "@/test/stories";
import { projectHandlers } from "@/test/projects";
import { NewProjectPage, type ProjectStep } from "./new-project-page";
import { ProjectPage } from "./project-page";
import type { ProjectView } from "./project-view";
import { ProjectsPage } from "./projects-page";
import type { ProjectsView } from "./projects-view";

function Page() {
    const [view, setView] = useState<ProjectsView>({});
    return (
        <AppShell me={ME}>
            <ProjectsPage view={view} onViewChange={setView} />
        </AppShell>
    );
}

const meta: Meta = { title: "Pages/Projects", parameters: { bare: true }, render: () => <Page /> };
export default meta;

export const Default: StoryObj = { name: "Projects", decorators: [withApp("/projects")] };
export const Loading: StoryObj = { decorators: [withApp("/projects", LOADING)] };
export const None: StoryObj = { decorators: [withApp("/projects", projectHandlers([]))] };
function Wizard() {
    const [step, setStep] = useState<ProjectStep>();
    return (
        <AppShell me={ME}>
            <NewProjectPage me={ME} step={step} onStep={setStep} onCreated={() => {}} />
        </AppShell>
    );
}

export const New: StoryObj = {
    name: "New project",
    decorators: [withApp("/projects/new")],
    render: () => <Wizard />,
};
function Single({ id }: { id: string }) {
    const [view, setView] = useState<ProjectView>({});
    return (
        <AppShell me={ME}>
            <ProjectPage id={id} view={view} onViewChange={setView} />
        </AppShell>
    );
}

export const One: StoryObj = {
    name: "One project",
    decorators: [withApp("/projects/kora")],
    render: () => <Single id="kora" />,
};
export const OneEmpty: StoryObj = {
    name: "One project, no documents",
    decorators: [withApp("/projects/sahara")],
    render: () => <Single id="sahara" />,
};
const archivedKora = projectHandlers();
archivedKora["projects.archive"]({ id: "kora", archived: true });
export const OneArchived: StoryObj = {
    name: "One project, archived",
    decorators: [withApp("/projects/kora", archivedKora)],
    render: One.render,
};
const SARA = { name: "Sara Amrani", email: "sara@example.com" };
export const OneAsked: StoryObj = {
    name: "One project, a question from a colleague",
    decorators: [
        withApp("/projects/sahara", {
            "projects.get": () => ({
                ...sampleProject("sahara", ME)!,
                tasks: [
                    {
                        id: "ask",
                        list: "mine",
                        type: "answer",
                        document: { id: "", title: "Supply of 500 trucks", kind: "cdc" },
                        count: 1,
                        ask: {
                            id: "ask",
                            interviewId: "first",
                            questionId: "fleet",
                            prompt: "Which trucks, and how many of each?",
                            from: SARA,
                        },
                        summary: "",
                        person: ME,
                        at: new Date(Date.now() - 2 * 3_600_000),
                    },
                ],
            }),
        }),
    ],
    render: OneEmpty.render,
};
export const OneStarted: StoryObj = {
    name: "One project, two documents being prepared",
    decorators: [
        withApp("/projects/sahara", {
            "projects.get": () => ({
                ...sampleProject("sahara", ME)!,
                interviews: [
                    {
                        id: "first",
                        title: "Supply of 500 trucks",
                        kind: "cdc",
                        answers: 6,
                        updatedAt: new Date(Date.now() - 19 * 3_600_000),
                    },
                    {
                        id: "second",
                        title: null,
                        kind: null,
                        answers: 1,
                        updatedAt: new Date(Date.now() - 42 * 3_600_000),
                    },
                ],
            }),
        }),
    ],
    render: OneEmpty.render,
};
export const OneLoading: StoryObj = {
    name: "One project, loading",
    decorators: [withApp("/projects/kora", LOADING)],
    render: One.render,
};
