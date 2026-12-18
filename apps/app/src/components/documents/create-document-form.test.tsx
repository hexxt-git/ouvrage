import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test } from "vitest";
import { testTrpc } from "@/test/trpc";
import { CreateDocumentForm } from "./create-document-form";

const agent = createAgent();

test("an agent can find, fill and submit the new document form", async () => {
    const { calls, wrapper } = testTrpc({
        "documents.create": (input) => ({ id: "d1", ...(input as object) }),
        "documents.list": () => [],
    });
    render(<CreateDocumentForm />, { wrapper });

    const components = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more");
    for (const entry of components)
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
    const labels = components.map((entry) => entry.label);
    for (const label of ["Title", "Type", "Create document"]) expect(labels).toContain(label);

    const result = await agent.act({
        steps: [
            { ref: "Title", action: "setValue", args: ["Checkout PRD"] },
            { ref: "Type", action: "setValue", args: ["Business requirements (BRD)"] },
            { ref: "Create document", action: "press" },
        ],
    });
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => expect(calls.find((call) => call.path === "documents.create")).toBeTruthy());
    expect(calls.find((call) => call.path === "documents.create")?.input).toEqual({
        title: "Checkout PRD",
        kind: "brd",
    });
});

test("a blank title is refused before anything is sent", async () => {
    const { calls, wrapper } = testTrpc({});
    render(<CreateDocumentForm />, { wrapper });
    await userEvent.click(screen.getByRole("button", { name: "Create document" }));
    expect(calls).toHaveLength(0);
});
