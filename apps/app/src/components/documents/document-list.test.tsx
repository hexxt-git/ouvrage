import { render, waitFor } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test } from "vitest";
import { testTrpc } from "@/test/trpc";
import { DocumentRow } from "./document-list";

let approve = false;
const agent = createAgent({ allow: (step) => !step.confirm || approve });

const document = {
    id: "0b6a3d4e-1111-4222-8333-444455556666",
    title: "Checkout PRD",
    kind: "prd" as const,
    createdAt: new Date(),
    updatedAt: new Date(),
};

test("deleting needs a person's approval, then sends the delete", async () => {
    const { calls, wrapper } = testTrpc({ "documents.remove": () => undefined, "documents.list": () => [] });
    render(
        <ul>
            <DocumentRow document={document} />
        </ul>,
        { wrapper },
    );
    const remove = {
        steps: [{ ref: "Delete Checkout PRD", action: "press", args: ["Delete forever"] }],
    };

    expect((await agent.act(remove)).ok).toBe(false);
    expect(calls.filter((call) => call.path === "documents.remove")).toHaveLength(0);

    approve = true;
    const result = await agent.act(remove);
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() =>
        expect(calls.find((call) => call.path === "documents.remove")?.input).toEqual({ id: document.id }),
    );
});
