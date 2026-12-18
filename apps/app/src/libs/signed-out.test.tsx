import {
    createMemoryHistory,
    createRootRouteWithContext,
    createRoute,
    createRouter,
    Outlet,
    redirect,
    RouterProvider,
} from "@tanstack/react-router";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { createTRPCClient } from "@trpc/client";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import type { AppRouter } from "@ouvrage/api";
import type { RouterContext } from "@/routes/__root";
import { Route as ForgotPassword } from "@/routes/forgot-password";
import { Route as ResetPassword } from "@/routes/reset-password";
import { Route as SignIn } from "@/routes/sign-in";
import { Route as SignUp } from "@/routes/sign-up";
import { Route as Verify } from "@/routes/verify";
import { testTrpc } from "@/test/trpc";
import { safeRedirect } from "./redirect";

afterEach(cleanup);

const PAGES = {
    "/sign-in": SignIn,
    "/sign-up": SignUp,
    "/verify": Verify,
    "/forgot-password": ForgotPassword,
    "/reset-password": ResetPassword,
};

/** The real guards of the signed-out pages, with a bare form, beside an app that needs a session. */
function open(address: string, me: () => unknown) {
    const { wrapper: Wrapper, queryClient, calls, link } = testTrpc({ me });
    const trpc = createTRPCOptionsProxy<AppRouter>({
        client: createTRPCClient<AppRouter>({ links: [link] }),
        queryClient,
    });
    const root = createRootRouteWithContext<RouterContext>()({ component: Outlet });
    const pages = Object.entries(PAGES).map(([path, { options }]) =>
        createRoute({
            getParentRoute: () => root,
            path,
            validateSearch: options.validateSearch,
            beforeLoad: options.beforeLoad as never,
            component: () => <p>Form at {path}</p>,
        }),
    );
    const app = ["/", "/logs"].map((path) =>
        createRoute({
            getParentRoute: () => root,
            path,
            beforeLoad: async () => {
                const known = await queryClient.fetchQuery(trpc.me.queryOptions()).catch(() => null);
                if (!known) throw redirect({ to: "/sign-in" as never });
            },
            component: () => <p>App at {path}</p>,
        }),
    );
    const router = createRouter({
        routeTree: root.addChildren([...pages, ...app] as never) as unknown as typeof root,
        history: createMemoryHistory({ initialEntries: [address] }),
        context: { queryClient, trpc },
    });
    render(
        <Wrapper>
            <RouterProvider router={router as never} />
        </Wrapper>,
    );
    return { router, queryClient, calls };
}

const signedIn = () => ({ id: "u1", name: "Ada", email: "ada@example.com" });
const signedOut = () => {
    throw new Error("UNAUTHORIZED");
};

test.each(Object.keys(PAGES))("%s sends someone signed in to the app", async (path) => {
    open(`${path}?email=ada@example.com`, signedIn);
    expect(await screen.findByText("App at /")).toBeTruthy();
});

test.each(Object.keys(PAGES))("%s shows to someone signed out", async (path) => {
    open(`${path}?email=ada@example.com`, signedOut);
    expect(await screen.findByText(`Form at ${path}`)).toBeTruthy();
});

test("someone signed in goes on to where they were heading", async () => {
    const { router } = open(`/sign-in?redirect=${encodeURIComponent("/logs?module=team")}`, signedIn);
    expect(await screen.findByText("App at /logs")).toBeTruthy();
    expect(router.state.location.search).toEqual({ module: "team" });
});

test("a session that ends lands on the form, not in a loop, and signing in again leaves it", async () => {
    let me: () => unknown = signedIn;
    const { router, queryClient, calls } = open("/sign-in", () => me());
    await screen.findByText("App at /");
    me = signedOut;
    queryClient.clear();
    await router.navigate({ to: "/sign-in" as never });
    expect(await screen.findByText("Form at /sign-in")).toBeTruthy();
    expect(calls.length).toBeLessThan(5);
    me = signedIn;
    await queryClient.invalidateQueries();
    await router.navigate({ to: "/sign-up" as never });
    await waitFor(() => expect(screen.getByText("App at /")).toBeTruthy());
});

test("a signed-out page is never where to go next", () => {
    expect(safeRedirect("/sign-in")).toBeUndefined();
    expect(safeRedirect("/x/../sign-up?redirect=/sign-in")).toBeUndefined();
    expect(safeRedirect("/logs?module=team")).toBe("/logs?module=team");
    expect(safeRedirect("/invite/inv_1")).toBe("/invite/inv_1");
});
