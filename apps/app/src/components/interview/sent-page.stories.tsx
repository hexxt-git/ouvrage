import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell } from "@/components/shell/app-shell";
import { sentHandlers } from "@/test/interviews";
import { LOADING, ME, withApp } from "@/test/stories";
import { SentPage } from "./sent-page";

const PATH = "/projects/sahara/answer/ask";

const meta: Meta = {
    title: "Pages/Question from a colleague",
    parameters: { bare: true },
    render: () => (
        <AppShell me={ME}>
            <SentPage projectId="sahara" askId="ask" />
        </AppShell>
    ),
};
export default meta;

const at = (options?: Parameters<typeof sentHandlers>[0]): StoryObj => ({
    decorators: [withApp(PATH, sentHandlers(options))],
});

export const Open = at();
export const Answered = at({
    patch: { status: "answered", by: { name: "Karim Belaïd", email: "member2@example.com" } },
});
export const Gone: StoryObj = {
    decorators: [
        withApp(PATH, {
            "interviews.sent": () => {
                throw {
                    error: { code: -32004, message: "gone", data: { code: "NOT_FOUND", httpStatus: 404 } },
                };
            },
        }),
    ],
};
export const Loading: StoryObj = {
    decorators: [withApp(PATH, { ...LOADING, "interviews.sent": () => new Promise(() => {}) })],
};
