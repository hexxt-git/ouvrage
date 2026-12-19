import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { Interview } from "@ouvrage/shared";
import { AppShell } from "@/components/shell/app-shell";
import { interviewHandlers } from "@/test/interviews";
import { LOADING, ME, withApp } from "@/test/stories";
import { InterviewPage } from "./interview-page";
import type { InterviewView } from "./interview-view";

const PATH = "/projects/sahara/new";
const THINK_MS = 900;

function Page(_: { answered?: number }) {
    const [view, setView] = useState<InterviewView>({});
    return (
        <AppShell me={ME}>
            <InterviewPage
                projectId="sahara"
                interviewId="first"
                view={view}
                onViewChange={setView}
                onFinished={() => {}}
                onImported={() => {}}
            />
        </AppShell>
    );
}

const meta: Meta<typeof Page> = {
    title: "Pages/New document",
    component: Page,
    parameters: { bare: true },
};
export default meta;
type Story = StoryObj<typeof Page>;

const at = (options: Parameters<typeof interviewHandlers>[0]): Pick<Story, "decorators"> => ({
    decorators: [withApp(PATH, interviewHandlers({ delay: THINK_MS, ...options }))],
});

/** Plays through from the first words to the draft. `answered` jumps ahead with sample answers. */
export const Start: Story = {
    args: { answered: 0 },
    decorators: [
        (Story, context) =>
            withApp(PATH, interviewHandlers({ delay: THINK_MS, answered: context.args.answered }))(
                Story,
                context as never,
            ),
    ],
};
/** The kind of document is known, and with it what is required. */
export const Required: Story = { name: "Required list", ...at({ answered: 5 }) };
/** Enough answers for a draft, with one skipped, one sent and one read in a file. */
export const Drafting: Story = at({
    answered: 9,
    before: (interview, people) => {
        interview.assign("budget", [people[2]!]);
        interview.skip("dates");
    },
});
export const End: Story = {
    name: "Enough to write",
    ...at({
        answered: 16,
        before: (interview, people) => {
            interview.skip("service");
            interview.assign("budget", [people[2]!]);
        },
    }),
};
export const Stalled: Story = {
    name: "The agent failed",
    ...at({ answered: 6, patch: (interview) => ({ ...interview, question: null, stalled: true }) }),
};
const byAgent = (change: Partial<Interview>) => (interview: Interview) => ({
    ...interview,
    scripted: false,
    ...change,
});
export const Thinking: Story = at({ answered: 5, patch: byAgent({ question: null, thinking: true }) });
export const SentBack: Story = {
    name: "The first answer says nothing",
    ...at({
        patch: byAgent({
            note: "One sentence on what you want to buy or build, and for whom, is enough to start.",
            typed: { need: { value: "not sure", source: null } },
        }),
    }),
};
export const Reading: Story = {
    name: "Reading the first files",
    ...at({ patch: byAgent({ reading: ["cahier-2024.pdf"] }) }),
};
export const Unread: Story = {
    name: "A file that can't be read",
    ...at({ patch: byAgent({ unread: ["scan-contrat.jpg"] }) }),
};
export const Writing: Story = {
    name: "Writing the document",
    decorators: [
        withApp(PATH, {
            ...interviewHandlers({ answered: 16, patch: byAgent({}) }),
            "interviews.finish": () => new Promise(() => {}),
        }),
    ],
};
/** Files never get to storage here: pick one to see it fail and be sent again. */
export const Upload: Story = {
    name: "A file that didn't go through",
    decorators: [
        withApp(PATH, {
            ...interviewHandlers({ answered: 3, patch: byAgent({}) }),
            "files.createUpload": () => {
                throw new Error("down");
            },
        }),
    ],
};
export const Unavailable: Story = {
    name: "The agent isn't set up",
    decorators: [
        withApp(PATH, {
            "interviews.get": () => {
                throw {
                    error: {
                        code: -32000,
                        message: "off",
                        data: { code: "PRECONDITION_FAILED", httpStatus: 412 },
                    },
                };
            },
        }),
    ],
};
export const Loading: Story = {
    decorators: [withApp(PATH, { ...LOADING, "interviews.get": () => new Promise(() => {}) })],
};
