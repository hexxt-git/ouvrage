import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { projectHandlers } from "@/test/projects";
import { testTrpc } from "@/test/trpc";
import { AppToaster } from "./app-toaster";
import { Sidebar } from "./sidebar";
import { useSidebar } from "./sidebar-state";

beforeEach(() => useSidebar.setState({ open: true, autoFolded: false }));

async function show(path: string) {
    const { wrapper: Wrapper } = testTrpc({
        ...projectHandlers(),
        "organizations.mine": () => ({ memberships: [], activeOrganizationId: null }),
    });
    const router = createRouter({
        routeTree: createRootRoute({
            component: () => (
                <>
                    <Sidebar me={{ name: "Amina Haddad", email: "amina@example.com" }} />
                    <AppToaster />
                </>
            ),
            notFoundComponent: () => null,
        }),
        history: createMemoryHistory({ initialEntries: [path] }),
    });
    render(
        <Wrapper>
            <RouterProvider router={router as never} />
        </Wrapper>,
    );
    await screen.findByRole("link", { name: "Overview" });
    return router;
}

const DOCUMENT = "/projects/kora/documents/kora-oran";

test.each([DOCUMENT, "/projects/kora/new"])(
    "%s folds the sidebar, and leaving opens it again",
    async (path) => {
        const router = await show(path);
        expect(await screen.findByRole("button", { name: "Unfold the menu" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Projects" }).title).toBe("Projects");
        await act(() => router.navigate({ to: "/team" as never }));
        expect(await screen.findByRole("button", { name: "Fold the menu" })).toBeTruthy();
    },
);

test("once toggled by hand, the sidebar stays as it was left", async () => {
    const router = await show(DOCUMENT);
    await userEvent.click(await screen.findByRole("button", { name: "Unfold the menu" }));
    await userEvent.click(await screen.findByRole("button", { name: "Fold the menu" }));
    await act(() => router.navigate({ to: "/team" as never }));
    expect(screen.getByRole("button", { name: "Unfold the menu" })).toBeTruthy();
});

test("what isn't built says so and stays on the page; the newest projects are listed", async () => {
    const router = await show("/projects/kora");
    expect((await screen.findByRole("link", { name: "Atlas Digital Bank" })).getAttribute("href")).toBe(
        "/projects/atlas",
    );
    await userEvent.click(screen.getByRole("button", { name: "Templates" }));
    expect(await screen.findByText("Templates: not available yet.")).toBeTruthy();
    expect(router.state.location.pathname).toBe("/projects/kora");
    expect(screen.getByRole("link", { name: "Knowledge base" }).getAttribute("href")).toBe("/knowledge");

    await userEvent.click(screen.getByRole("link", { name: "Helio Solar Plant" }));
    expect(router.state.location.pathname).toBe("/projects/helio");
});
