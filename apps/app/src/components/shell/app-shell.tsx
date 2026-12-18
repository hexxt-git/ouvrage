import type { ReactNode } from "react";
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
    return (
        <div className="flex h-dvh gap-2.5 p-2.5">
            <Sidebar me={me} />
            <main className="relative flex min-w-0 flex-1 flex-col gap-5.5 overflow-auto rounded-panel border border-line-strong bg-surface p-7">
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
