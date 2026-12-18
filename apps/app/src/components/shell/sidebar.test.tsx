import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { projectHandlers } from "@/test/projects";
import { testTrpc } from "@/test/trpc";
import { AppToaster } from "./app-toaster";
import { Sidebar } from "./sidebar";

test("what isn't built says so and stays on the page; the newest projects are listed", async () => {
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
        history: createMemoryHistory({ initialEntries: ["/projects/kora"] }),
    });
    render(
        <Wrapper>
            <RouterProvider router={router as never} />
        </Wrapper>,
    );
    expect((await screen.findByRole("link", { name: "Atlas Digital Bank" })).getAttribute("href")).toBe(
        "/projects/atlas",
    );
    for (const [name, message] of [
        ["Templates", "Templates: not available yet."],
        ["Knowledge base", "Knowledge base: not available yet."],
    ] as const) {
        await userEvent.click(screen.getByRole("button", { name }));
        expect(await screen.findByText(message)).toBeTruthy();
    }
    expect(router.state.location.pathname).toBe("/projects/kora");

    await userEvent.click(screen.getByRole("link", { name: "Helio Solar Plant" }));
    expect(router.state.location.pathname).toBe("/projects/helio");
});
