import { useState } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test } from "vitest";
import { LOADING, withApp } from "@/test/stories";
import { DocumentsPage } from "./documents-page";
import { toggleSort, validateDocumentsView, type DocumentsView } from "./documents-view";

const agent = createAgent();

function show(initial: DocumentsView = {}, handlers = {}) {
    function Page() {
        const [view, setView] = useState(initial);
        return <DocumentsPage view={view} onViewChange={setView} />;
    }
    render(withApp("/documents", handlers)(() => <Page />, {} as never));
}

const titles = () =>
    screen
        .queryAllByRole("link")
        .filter((link) => /\/documents\//.test(link.getAttribute("href") ?? ""))
        .map((link) => link.textContent);

test("every control has a name, and an agent can search by title or by project", async () => {
    show();
    await waitFor(() => expect(titles()).toHaveLength(12));
    expect(titles()[0]).toBe("Oran hospital construction");
    for (const entry of agent.snapshot())
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
    const result = await agent.act({
        steps: [{ ref: "Search by title or project", action: "setValue", args: ["helio"] }],
    });
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => expect(titles()).toHaveLength(2));
    expect(screen.getByText("2 documents")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Helio Solar Plant" })[0]!.getAttribute("href")).toBe(
        "/projects/helio",
    );
});

test("a column's name sorts by it, then flips it", async () => {
    show();
    await waitFor(() => expect(titles()).toHaveLength(12));
    const press = () => userEvent.click(screen.getByRole("button", { name: "Document" }));
    await press();
    await waitFor(() => expect(titles()[0]).toBe("200 MW plant construction"));
    await press();
    await waitFor(() => expect(titles()[0]).toBe("Relocation of 1,200 staff"));
});

test("a status narrows the list, and one without documents says so", async () => {
    show({ status: "review" });
    await waitFor(() => expect(titles()).toHaveLength(3));
    await userEvent.type(screen.getByRole("searchbox"), "nothing like it");
    expect(await screen.findByText("No document matches.")).toBeTruthy();
});

test("those being prepared come first, and have a status of their own", async () => {
    const open = [
        {
            id: "a",
            title: "Supply of 500 trucks",
            kind: "cdc",
            answers: 3,
            updatedAt: new Date(),
            project: { id: "sahara", name: "Sahara Logistics", people: [] },
        },
    ];
    show({}, { "interviews.open": () => open });
    const link = await screen.findByRole("link", { name: "Supply of 500 trucks" });
    expect(link.getAttribute("href")).toBe("/projects/sahara/new?interview=a");
    await waitFor(() => expect(titles()).toHaveLength(12));
    expect(screen.getByText("13 documents")).toBeTruthy();
    cleanup();
    show({ status: "preparing" }, { "interviews.open": () => open });
    await screen.findByRole("link", { name: "Supply of 500 trucks" });
    expect(titles()).toHaveLength(0);
    expect(screen.getByText("1 document")).toBeTruthy();
});

test("while they load the page doesn't call itself empty", async () => {
    show({}, LOADING!);
    const table = await screen.findByRole("table", { name: "Documents" });
    expect(table.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByText(/No documents yet/)).toBeNull();
});

test("the view in the URL is checked, and the default sort leaves it alone", () => {
    expect(validateDocumentsView({ status: "lost", kind: "prd", sort: "x" })).toMatchObject({
        status: undefined,
        kind: "prd",
        sort: undefined,
    });
    expect(toggleSort({}, "edited")).toEqual({ sort: undefined, dir: "asc" });
    expect(toggleSort({ sort: "title", dir: "desc" }, "edited")).toEqual({
        sort: undefined,
        dir: undefined,
    });
});
