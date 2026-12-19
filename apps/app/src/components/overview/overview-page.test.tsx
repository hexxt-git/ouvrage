import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test } from "vitest";
import type { OverviewData } from "@ouvrage/shared";
import { LOADING, withApp } from "@/test/stories";
import { OverviewPage } from "./overview-page";
import { useOverviewView } from "./overview-view";

const agent = createAgent();

beforeEach(() => useOverviewView.setState({ list: "issues" }, true));

const show = (data?: OverviewData) =>
    render(
        <>
            {withApp("/overview", data && { "overview.get": () => data })(
                () => (
                    <OverviewPage />
                ),
                {} as never,
            )}
        </>,
    );

const linksIn = (card: string) =>
    within(screen.getByRole("tabpanel", { name: card }))
        .getAllByRole("listitem")
        .map((item) => within(item).getByRole("link"));

test("shows the workspace's figures, and where to start", async () => {
    show();
    expect(await screen.findByText("Document health is 86%, up 12 points")).toBeTruthy();
    expect(screen.getByRole("link", { name: "New project" }).getAttribute("href")).toBe("/projects/new");
    expect(screen.getByText("128")).toBeTruthy();
    expect(screen.getByText("of 12 in your projects")).toBeTruthy();
    expect(screen.getByText("1,246")).toBeTruthy();
    expect(screen.getByText("documents to approve")).toBeTruthy();
});

test("an agent can filter the open issues, and each one leads to its project", async () => {
    show();
    await screen.findByText("No penalty clause for late handover of the building");
    expect(linksIn("Open issues")).toHaveLength(8);
    expect(linksIn("Open issues")[0]!.getAttribute("href")).toBe("/projects/kora");

    const filtered = await agent.act({
        steps: [{ ref: "Filter issues by category", action: "setValue", args: ["repetition"] }],
    });
    expect(filtered.ok, filtered.error?.message).toBe(true);
    expect(linksIn("Open issues").map((link) => link.textContent)).toEqual([
        expect.stringContaining("The disaster recovery plan is written twice"),
        expect.stringContaining("The list of hospitals appears in two sections"),
    ]);
});

test("an agent can switch to the running projects and filter them by status", async () => {
    show();
    await screen.findByText("No penalty clause for late handover of the building");
    const switched = await agent.act({
        steps: [{ ref: "Show", action: "setValue", args: ["projects"] }],
    });
    expect(switched.ok, switched.error?.message).toBe(true);
    await waitFor(() => expect(linksIn("Running projects")).toHaveLength(4));
    expect(screen.queryByRole("radio", { name: /Complete/ })).toBeNull();

    const filtered = await agent.act({
        steps: [{ ref: "Filter by status", action: "setValue", args: ["inProgress"] }],
    });
    expect(filtered.ok, filtered.error?.message).toBe(true);
    await waitFor(() =>
        expect(linksIn("Running projects").map((link) => link.getAttribute("href"))).toEqual([
            "/projects/northwind",
        ]),
    );
});

test("the recent documents have a tab, filtered by status, and open", async () => {
    show();
    await userEvent.click(await screen.findByRole("tab", { name: "Recent documents" }));
    await waitFor(() => expect(linksIn("Recent documents")).toHaveLength(10));
    expect(linksIn("Recent documents")[0]!.getAttribute("href")).toBe("/projects/kora/documents/kora-oran");
    await userEvent.click(screen.getByRole("radio", { name: /Approved/ }));
    expect(linksIn("Recent documents")).toHaveLength(3);
});

test("the open tab is remembered, the filters aren't, and a tab that no longer exists is ignored", async () => {
    show();
    await userEvent.click(await screen.findByRole("tab", { name: "Recent documents" }));
    await userEvent.click(await screen.findByRole("radio", { name: /Approved/ }));
    expect(JSON.parse(localStorage.getItem("overview")!).state).toEqual({ list: "documents" });

    const reloadWith = async (list: string) => {
        useOverviewView.setState({ list: "issues" }, true);
        localStorage.setItem("overview", JSON.stringify({ state: { list }, version: 0 }));
        await useOverviewView.persist.rehydrate();
        return useOverviewView.getState().list;
    };
    expect(await reloadWith("projects")).toBe("projects");
    expect(await reloadWith("gone")).toBe("issues");
});

test("recent activity is the last ten entries of the workspace log", async () => {
    show();
    const card = await screen.findByRole("region", { name: "Recent activity" });
    expect(await within(card).findAllByRole("listitem")).toHaveLength(10);
    expect(within(card).getByRole("link", { name: "View log" }).getAttribute("href")).toBe("/logs");
});

test("a falling score and a workspace with nothing in it read correctly", async () => {
    show({
        health: { score: 70, change: -1 },
        caught: 0,
        approved: 0,
        documents: 1,
        requirements: 0,
        awaiting: 1,
        issues: [],
    });
    expect(await screen.findByText("Document health is 70%, down 1 point")).toBeTruthy();
    expect(screen.getByText("of 1 in your projects")).toBeTruthy();
    expect(screen.getByText("No open issues.")).toBeTruthy();
});

test("a colleague's question waits on the overview, with how many more there are", async () => {
    const question = (id: string) => ({
        id,
        prompt: `Which site opens first, ${id}?`,
        title: "Depot",
        from: { name: "Amina", email: "amina@example.com" },
        project: { id: "p1", name: "Fleet" },
    });
    show({
        health: null,
        caught: 0,
        approved: 0,
        documents: 0,
        requirements: 0,
        awaiting: 0,
        issues: [],
        questions: [question("a"), question("b")],
    });
    const card = await screen.findByRole("region", { name: "Questions for you" });
    expect(within(card).getByText("Amina asks you, for “Depot” · 1 more after it")).toBeTruthy();
    expect(within(card).getByRole("link").getAttribute("href")).toBe("/projects/p1/answer/a");
});

test("contradictions have a filter of their own once there are some, and a score without a past says only itself", async () => {
    show({
        health: { score: 92, change: null },
        caught: 1,
        approved: 0,
        documents: 1,
        requirements: 3,
        awaiting: 0,
        issues: [
            {
                id: "c1",
                category: "contradiction",
                summary: "Two opening dates",
                document: { id: "d1", title: "Depot", kind: "cdc" },
                section: "5. Schedule",
                project: { id: "p1", name: "Fleet" },
                owner: { name: "Amina", email: "amina@example.com" },
            },
        ],
    });
    expect(await screen.findByText("Document health is 92%")).toBeTruthy();
    expect(screen.getByRole("radio", { name: /Contradiction/ })).toBeTruthy();
});

test("while it loads it says so, without figures or empty messages; a failure says that", async () => {
    let fail = () => {};
    render(
        <>
            {withApp("/overview", {
                ...LOADING,
                "overview.get": () =>
                    new Promise((_, reject) => {
                        fail = () => reject(new Error("down"));
                    }),
            })(
                () => (
                    <OverviewPage />
                ),
                {} as never,
            )}
        </>,
    );
    expect((await screen.findAllByText("Loading…")).length).toBeGreaterThan(0);
    expect(screen.queryByText("No open issues.")).toBeNull();
    expect(screen.queryByText(/of 0/)).toBeNull();
    expect(screen.queryByText("–")).toBeNull();
    fail();
    expect(await screen.findByText("The overview could not be loaded. Try again in a moment.")).toBeTruthy();
});
