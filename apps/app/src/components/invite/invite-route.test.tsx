import type { ReactNode } from "react";
import {
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
    RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { Route } from "@/routes/invite.$id";
import { testTrpc } from "@/test/trpc";

const auth = vi.hoisted(() => ({ user: null as { email: string } | null }));
vi.mock("@/libs/auth-client", () => ({
    authClient: {
        getSession: async () => ({ data: auth.user && { user: auth.user } }),
        signOut: async () => {
            auth.user = null;
        },
    },
}));
// jsdom can't measure the wordmark it draws.
vi.mock("@/components/shell/frame", () => ({ Frame: ({ children }: { children: ReactNode }) => children }));

beforeEach(() => {
    auth.user = { email: "ada@example.com" };
});

function open(hasAccount: boolean) {
    const { wrapper: Wrapper } = testTrpc({
        "invitations.get": () => ({
            id: "inv_1",
            email: "new@example.com",
            role: "member",
            status: "pending",
            expired: false,
            organizationName: "Sonelgaz",
            inviterName: "Ada",
            hasAccount,
        }),
    });
    const root = createRootRoute();
    const invite = Route.update({
        id: "/invite/$id",
        path: "/invite/$id",
        getParentRoute: () => root,
    } as never);
    const signIn = createRoute({
        getParentRoute: () => root,
        path: "/sign-in",
        component: () => <p>Login page</p>,
    });
    const router = createRouter({
        routeTree: root.addChildren([invite as never, signIn]),
        history: createMemoryHistory({ initialEntries: ["/invite/inv_1"] }),
    });
    render(
        <Wrapper>
            <RouterProvider router={router as never} />
        </Wrapper>,
    );
}

test("someone new, opened from another account, gets to set a password rather than a login page", async () => {
    open(false);
    await userEvent.click(await screen.findByRole("button", { name: "Log out and set a password" }));
    expect(await screen.findByLabelText("Password")).toBeTruthy();
    expect(screen.getByText(/You don't have an account yet/)).toBeTruthy();
    expect(screen.queryByText("Login page")).toBeNull();
});

test("someone with an account is sent to log in with it", async () => {
    open(true);
    await userEvent.click(await screen.findByRole("button", { name: "Log out and switch account" }));
    expect(await screen.findByText("Login page")).toBeTruthy();
});
