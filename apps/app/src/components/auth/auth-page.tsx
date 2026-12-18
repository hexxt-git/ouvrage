import { useEffect, useRef, type ReactNode } from "react";
import { useBlocker, useRouter } from "@tanstack/react-router";
import { GridPattern } from "@/components/brand/grid-pattern";
import { leavePage, StaggeredPage } from "@/components/common/page-motion";
import { PreferencesBar } from "@/components/preferences/preferences-bar";
import { Frame } from "@/components/shell/frame";
import { AuthArt } from "./auth-art";

/**
 * The signed-out layout: the form on the left of the card, the art on the right. The form's parts rise in
 * one by one, and it fades out before the next page shows.
 */
export function AuthPage({
    page = "form",
    children,
}: {
    /** Names what is inside: when it changes, the new content rises in too. */
    page?: string;
    children: ReactNode;
}) {
    const content = useRef<HTMLDivElement>(null);
    const leaving = useRef<ReturnType<typeof leavePage>>(null);
    const router = useRouter();

    useBlocker({
        enableBeforeUnload: false,
        shouldBlockFn: async ({ current, next }) => {
            if (current.pathname !== next.pathname && content.current) {
                leaving.current = leavePage(content.current);
                await leaving.current.finished.catch(() => {});
            }
            return false;
        },
    });
    // Still here once a navigation has settled: it led back to this page, whose form must return.
    useEffect(() => router.subscribe("onResolved", () => leaving.current?.cancel()), [router]);

    return (
        <Frame className="justify-center">
            <GridPattern variant="login" followPointer />
            <PreferencesBar className="absolute end-4 top-4 z-10" />
            <AuthArt className="pointer-events-none absolute top-1/2 left-[48.2%] hidden w-[min(678px,52%)] -translate-y-1/2 lg:block" />
            <main className="relative flex px-6 pt-20 pb-10 sm:px-12 lg:px-[10.5%] lg:py-10 lg:[@media(max-height:900px)]:py-5">
                <StaggeredPage key={page} ref={content}>
                    {children}
                </StaggeredPage>
            </main>
        </Frame>
    );
}
