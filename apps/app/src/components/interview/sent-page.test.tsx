import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import { sentHandlers } from "@/test/interviews";
import { withApp } from "@/test/stories";
import { SentPage } from "./sent-page";

const agent = createAgent();
beforeEach(() => localStorage.clear());

const show = (handlers: Record<string, (input: unknown) => unknown>) =>
    render(
        <>
            {withApp("/projects/sahara/answer/ask", handlers)(
                () => (
                    <SentPage projectId="sahara" askId="ask" />
                ),
                {} as never,
            )}
        </>,
    );
const question = () => screen.findByRole("heading", { level: 2, name: "What do you need?" });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const type = async (text: string) => {
    const result = await agent.act({
        steps: [{ ref: "What do you need?", action: "setValue", args: [text] }],
    });
    expect(result.ok, result.error?.message).toBe(true);
};

test("a colleague sees who asks and for what, and their answer is sent", async () => {
    const handlers = sentHandlers({ answered: 0 });
    const reply = vi.fn(handlers["interviews.reply"]);
    show({ ...handlers, "interviews.reply": reply });
    await question();
    expect(screen.getByText(/asks you/)).toBeTruthy();
    expect(screen.getByText(/For a new document/)).toBeTruthy();
    for (const entry of agent.snapshot())
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();

    await press("Send the answer");
    expect(await screen.findByText("Answer first, or say you can't.")).toBeTruthy();
    expect(reply).not.toHaveBeenCalled();
    await type("300 trucks");
    await press("Send the answer");
    expect(await screen.findByRole("heading", { name: "Your answer is sent" })).toBeTruthy();
    expect(reply).toHaveBeenCalledWith({
        projectId: "sahara",
        id: "ask",
        answer: { value: "300 trucks", text: "300 trucks" },
    });
    expect(localStorage.length).toBe(0);
    expect(screen.getByRole("link", { name: "Back to the project" }).getAttribute("href")).toBe(
        "/projects/sahara",
    );
});

test("what is typed is kept, and back after a reload", async () => {
    const handlers = sentHandlers({ answered: 0 });
    const { unmount } = show(handlers);
    await question();
    await type("300 tr");
    unmount();
    await waitFor(() => expect(localStorage.length).toBe(0));
    show(handlers);
    await question();
    expect(screen.getByRole("textbox", { name: "What do you need?" }).textContent).toBe("300 tr");
});

test("one can say one can't answer", async () => {
    show(sentHandlers({ answered: 0 }));
    await question();
    await press("I can't answer");
    expect(await screen.findByRole("heading", { name: "You said you can't answer" })).toBeTruthy();
});

test("a question someone else has answered says so", async () => {
    show(
        sentHandlers({ patch: { status: "answered", by: { name: "Karim Belaïd", email: "k@example.com" } } }),
    );
    expect(await screen.findByRole("heading", { name: "Karim Belaïd has answered already" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Send the answer" })).toBeNull();
});
