import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { buttonClass } from "@ouvrage/ui/button";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Loading } from "@/components/common/loading";
import { PageHeaderSkeleton } from "./page-header";
import { Sidebar } from "./sidebar";

/** The signed-in layout: navigation on the steel ground beside a white panel. */
export function AppShell({
    me,
    children,
}: {
    /** Null while the session loads. */
    me: { name: string; email: string } | null;
    children: ReactNode;
}) {
    const { t } = useTranslation();
    return (
        <div className="flex h-dvh gap-2.5 p-2.5">
            {/* Moves the focus itself: an address with a # would be a page of the router. */}
            <a
                href="#main"
                onClick={(event) => {
                    event.preventDefault();
                    document.getElementById("main")?.focus();
                }}
                className={buttonClass(
                    "primary",
                    "lg",
                    "fixed start-3 top-3 z-50 -translate-y-20 border-ink bg-ink text-surface shadow-none focus-visible:translate-y-0",
                )}
            >
                {t("nav.skip")}
            </a>
            <Sidebar me={me} />
            <main
                id="main"
                tabIndex={-1}
                className="outline-none relative flex min-w-0 flex-1 flex-col gap-5.5 overflow-auto rounded-panel border border-line-strong bg-surface p-7"
            >
                {children}
            </main>
        </div>
    );
}

/** The app before it knows who is signed in, or which page they may see. */
export function AppShellSkeleton() {
    return (
        <AppShell me={null}>
            <Loading className="flex min-h-0 flex-1 flex-col gap-5.5">
                <PageHeaderSkeleton />
                <Skeleton className="h-auto min-h-0 flex-1 rounded-panel bg-graphite/5" />
            </Loading>
        </AppShell>
    );
}
