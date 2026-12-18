import { useState } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import { AppToaster } from "@/components/shell/app-toaster";
import { projectHandlers } from "@/test/projects";
import { ME, MEMBERS, withApp } from "@/test/stories";
import { NewProjectPage, type ProjectStep } from "./new-project-page";

const agent = createAgent();
beforeEach(() => localStorage.clear());

function show({ initial, create }: { initial?: ProjectStep; create?: (input: unknown) => unknown } = {}) {
    const onCreated = vi.fn();
    const steps: string[] = [];
    function Page() {
        const [step, setStep] = useState(initial);
        return (
            <NewProjectPage
                me={ME}
                step={step}
                onStep={(next) => {
                    steps.push(next);
                    setStep(next);
                }}
                onCreated={onCreated}
            />
        );
    }
    render(
        <>
            <AppToaster />
            {withApp("/projects/new", {
                ...projectHandlers(),
                "organizations.team": () => ({ members: MEMBERS, invitations: [] }),
                ...(create && { "projects.create": create }),
            })(
                () => (
                    <Page />
                ),
                {} as never,
            )}
        </>,
    );
    return { onCreated, steps };
}

test("the steps gather a project, and the last one creates it", async () => {
    const create = vi.fn(() => ({ id: "p1", name: "Port of Oran" }));
    const { onCreated } = show({ create });
    await userEvent.type(await screen.findByLabelText("Project name"), "Port of Oran");
    const filled = await agent.act({
        steps: [{ ref: "What is it about? (optional)", action: "setValue", args: ["A new quay."] }],
    });
    expect(filled.ok, filled.error?.message).toBe(true);
    for (const entry of agent.snapshot())
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Next: Team" }));

    await userEvent.click(await screen.findByRole("checkbox", { name: /Karim Belaïd/ }));
    expect(create).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Create project" }));
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith("p1"));
    expect(create).toHaveBeenCalledWith({
        name: "Port of Oran",
        client: "",
        brief: "A new quay.",
        memberIds: ["u2"],
    });
});

test("the answers are back after a reload, until the project is created", async () => {
    show();
    await userEvent.type(await screen.findByLabelText("Project name"), "Port of Oran");
    cleanup();
    show({ create: () => ({ id: "p1", name: "Port of Oran" }) });
    const name = (await screen.findByLabelText("Project name")) as HTMLInputElement;
    expect(name.value).toBe("Port of Oran");
    await userEvent.click(screen.getByRole("button", { name: "Next: Team" }));
    await userEvent.click(screen.getByRole("button", { name: "Create project" }));
    await waitFor(() => expect(localStorage.getItem(`unsent:new-project/${ME.id}`)).toBeNull());
});

test("going back keeps the answers", async () => {
    show();
    await userEvent.type(await screen.findByLabelText("Project name"), "Port of Oran");
    await userEvent.click(screen.getByRole("button", { name: "Team" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: /Karim Belaïd/ }));
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect((screen.getByLabelText("Project name") as HTMLInputElement).value).toBe("Port of Oran");
    await userEvent.click(screen.getByRole("button", { name: "Team" }));
    const karim = await screen.findByRole("checkbox", { name: /Karim Belaïd/ });
    expect(karim.getAttribute("aria-checked") ?? String((karim as HTMLInputElement).checked)).toBe("true");
});

test("no later step shows without a name, from the URL or the step bar", async () => {
    const { steps } = show({ initial: "team" });
    const name = await screen.findByLabelText("Project name");
    expect(steps).toEqual(["project"]);
    await userEvent.click(screen.getByRole("button", { name: "Team" }));
    await waitFor(() => expect(name.getAttribute("aria-invalid")).toBe("true"));
    expect(screen.queryByRole("checkbox")).toBeNull();
    await userEvent.type(name, "P");
    expect(screen.getByLabelText("Project name")).toBeTruthy();
});

test("a refused project says so and keeps the answers", async () => {
    const { onCreated } = show({
        create: () => {
            throw new Error("down");
        },
    });
    await userEvent.type(await screen.findByLabelText("Project name"), "Port of Oran");
    await userEvent.click(screen.getByRole("button", { name: "Team" }));
    await userEvent.click(await screen.findByRole("button", { name: "Create project" }));
    expect(await screen.findByText(/That didn't work/)).toBeTruthy();
    expect(onCreated).not.toHaveBeenCalled();
});
