import type { ReactNode } from "react";
import {
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
    redirect,
    RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "next-themes";
import { expect, test, vi } from "vitest";
import { AuthPage } from "./auth-page";

// jsdom can't measure the wordmark it draws.
vi.mock("@/components/shell/frame", () => ({ Frame: ({ children }: { children: ReactNode }) => children }));

test("the form fades out before the next page, and comes back if that leads here again", async () => {
    let finish = () => {};
    const cancel = vi.fn();
    vi.spyOn(Element.prototype, "animate").mockImplementation((frames) => {
        const isLeaving = !Array.isArray(frames);
        return {
            finished: isLeaving ? new Promise<void>((resolve) => (finish = resolve)) : Promise.resolve(),
            cancel: isLeaving ? cancel : () => {},
        } as unknown as Animation;
    });
    const root = createRootRoute();
    const route = (path: string, text: string) =>
        createRoute({
            getParentRoute: () => root,
            path,
            component: () => (
                <AuthPage>
                    <p>{text}</p>
                </AuthPage>
            ),
        });
    const bounce = createRoute({
        getParentRoute: () => root,
        path: "/verify",
        beforeLoad: () => {
            throw redirect({ to: "/sign-up" });
        },
    });
    const router = createRouter({
        routeTree: root.addChildren([route("/sign-in", "First"), route("/sign-up", "Second"), bounce]),
        history: createMemoryHistory({ initialEntries: ["/sign-in"] }),
    });
    render(
        <ThemeProvider attribute="class">
            <RouterProvider router={router as never} />
        </ThemeProvider>,
    );
    await screen.findByText("First");

    act(() => void router.navigate({ to: "/sign-up" }));
    await waitFor(() => expect(screen.getByText("First").parentElement!.inert).toBe(true));
    expect(screen.queryByText("Second")).toBeNull();
    await act(async () => finish());
    expect(await screen.findByText("Second")).toBeTruthy();

    cancel.mockClear();
    act(() => void router.navigate({ to: "/verify" }));
    await waitFor(() => expect(screen.getByText("Second").parentElement!.inert).toBe(true));
    await act(async () => finish());
    await waitFor(() => expect(screen.getByText("Second").parentElement!.inert).toBe(false));
});
