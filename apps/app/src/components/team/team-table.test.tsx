import { useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import { TeamTable, type TeamActions, type TeamInvitation, type TeamMember } from "./team-table";
import type { TeamView } from "./team-view";

const agent = createAgent();
const day = (n: number) => new Date(Date.UTC(2026, 10, n));
const future = new Date(Date.now() + 86_400_000);

const members: TeamMember[] = [
    {
        id: "m1",
        userId: "u1",
        name: "Ada Admin",
        email: "ada@example.com",
        role: "admin",
        jobTitle: "CTO",
        createdAt: day(1),
    },
    {
        id: "m2",
        userId: "u2",
        name: "Karim",
        email: "karim@example.com",
        role: "member",
        jobTitle: null,
        createdAt: day(2),
    },
];
const invitations: TeamInvitation[] = [
    {
        id: "i1",
        email: "lina@example.com",
        role: "member",
        expiresAt: future,
        createdAt: day(3),
        inviterName: "Ada Admin",
    },
    {
        id: "i2",
        email: "old@example.com",
        role: "admin",
        expiresAt: day(1),
        createdAt: day(1),
        inviterName: "Ada Admin",
    },
];

const stubs = (): TeamActions => ({
    setRole: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    leave: vi.fn(async () => {}),
    resend: vi.fn(async () => {}),
    revoke: vi.fn(async () => {}),
});

/** The route's part: the view is held outside the table. */
function Table(props: Partial<Parameters<typeof TeamTable>[0]>) {
    const [view, setView] = useState<TeamView>({});
    return (
        <TeamTable
            members={members}
            invitations={invitations}
            meId="u1"
            isAdmin
            workspace="Sonelgaz"
            actions={stubs()}
            view={view}
            onViewChange={setView}
            {...props}
        />
    );
}
const table = (props: Partial<Parameters<typeof TeamTable>[0]> = {}) => <Table {...props} />;

const names = () =>
    screen
        .getAllByRole("row")
        .slice(1)
        .map((row) => within(row).getAllByRole("cell")[0]!.textContent);

test("shows members and invitations with their status, newest first", () => {
    render(table());
    expect(names()).toEqual([
        "Llina@example.comInvited by Ada Admin",
        "KKarimkarim@example.com",
        "AAAda AdminYouada@example.com · CTO",
        "Oold@example.comInvited by Ada Admin",
    ]);
    const rows = screen.getAllByRole("row");
    expect(within(rows[1]!).getByText("Invited")).toBeTruthy();
    expect(within(rows[4]!).getByText("Expired")).toBeTruthy();
    expect(screen.getByText("4 people")).toBeTruthy();
});

test("an agent can search, filter and sort", async () => {
    render(table());
    for (const entry of agent.snapshot().filter((item) => !item.offPage))
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();

    const result = await agent.act({
        steps: [{ ref: "Search by name or email", action: "setValue", args: ["example.com"] }],
    });
    expect(result.ok, result.error?.message).toBe(true);
    await userEvent.click(screen.getByRole("combobox", { name: "Filter by status" }));
    await userEvent.click(await screen.findByRole("option", { name: "Active" }));
    await waitFor(() => expect(names()).toHaveLength(2));
    await userEvent.clear(screen.getByRole("searchbox"));
    await userEvent.type(screen.getByRole("searchbox"), "nobody");
    expect(screen.getByText("No one matches these filters.")).toBeTruthy();
});

test("a column's name sorts by it, and flips it when pressed again", async () => {
    render(table());
    const sorted = () =>
        screen
            .getAllByRole("columnheader")
            .filter((header) => !["none", null].includes(header.getAttribute("aria-sort")))
            .map((header) => `${header.textContent} ${header.getAttribute("aria-sort")}`);
    const first = () => names()[0];
    expect(sorted()).toEqual(["Added descending"]);

    const member = screen.getByRole("button", { name: "Member" });
    await userEvent.click(member);
    expect(sorted()).toEqual(["Member ascending"]);
    expect(first()).toContain("Ada Admin");
    await userEvent.click(member);
    expect(sorted()).toEqual(["Member descending"]);
    expect(first()).toContain("old@example.com");

    await userEvent.click(screen.getByRole("button", { name: "Status" }));
    expect(first()).toContain("Karim");
    await userEvent.click(screen.getByRole("button", { name: "Added" }));
    expect(sorted()).toEqual(["Added descending"]);
    expect(first()).toContain("lina@example.com");
});

test("removing a member asks first and names them", async () => {
    const actions = stubs();
    render(table({ actions }));
    await userEvent.click(screen.getByRole("button", { name: "Actions for Karim" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Remove from workspace" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).toContain("Remove Karim?");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(actions.remove).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Actions for Karim" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Remove from workspace" }));
    const again = await screen.findByRole("alertdialog");
    const confirm = within(again).getByRole("button", { name: "Remove from workspace" });
    expect(confirm.getAttribute("data-agent-confirm")).toBeTruthy();
    await userEvent.click(confirm);
    await waitFor(() => expect(actions.remove).toHaveBeenCalledWith(members[1]));
});

test("a member who is not an admin can only leave", async () => {
    render(table({ isAdmin: false, meId: "u2", invitations: [] }));
    expect(screen.queryByRole("button", { name: "Actions for Ada Admin" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Actions for Karim" }));
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Leave workspace"]);
});

test("a team still loading, or that failed to, doesn't read as an empty one", () => {
    const empty = { members: [], invitations: [] };
    const { rerender } = render(table({ ...empty, state: "loading" }));
    expect(screen.getByRole("table").getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByText("No one matches these filters.")).toBeNull();
    rerender(table({ ...empty, state: "failed" }));
    expect(screen.getByText("The team could not be loaded. Try again in a moment.")).toBeTruthy();
});
