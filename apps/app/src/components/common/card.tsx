import { useId, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { buttonClass } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Loading } from "@/components/common/loading";

export const filterTabClass = "h-9.5 gap-2 px-3.5 text-sm";

export function Card({
    title,
    action,
    className,
    children,
}: {
    title?: string;
    /** At the end of the title's line. */
    action?: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    const id = useId();
    return (
        <section
            aria-labelledby={title && id}
            className={cn(
                "flex min-h-0 min-w-0 flex-col overflow-hidden rounded-panel border border-line",
                className,
            )}
        >
            {title && (
                <div className="flex h-13.5 shrink-0 items-center justify-between gap-4 px-5.5 max-md:px-4">
                    <h2
                        id={id}
                        className="font-display text-xl leading-7 font-bold tracking-[-0.01em] text-ink"
                    >
                        {title}
                    </h2>
                    {action}
                </div>
            )}
            {children}
        </section>
    );
}

/**
 * Fills the rest of the card and scrolls inside it; on a phone it is as long as it is, and the page scrolls. `relative` keeps the rows' `sr-only` text
 * inside too: it is absolutely positioned and would otherwise lengthen the page.
 */
export function CardList({ children }: { children: ReactNode }) {
    return (
        <ul className="relative min-h-0 flex-1 overflow-y-auto border-t border-table-line font-display md:max-h-96 xl:max-h-none">
            {children}
        </ul>
    );
}

export function CardEmpty({ className, children }: { className?: string; children: ReactNode }) {
    return (
        <p
            className={cn(
                "border-t border-table-line px-5.5 py-5 max-md:px-4 font-display text-subtitle font-medium text-muted",
                className,
            )}
        >
            {children}
        </p>
    );
}

export function CardLink({
    to,
    className,
    children,
}: {
    to: "/projects" | "/logs";
    className?: string;
    children: ReactNode;
}) {
    return (
        <Link
            to={to}
            className={buttonClass("ghost", "md", cn("-me-2.5 shrink-0 px-2.5 text-sm", className))}
        >
            {children}
        </Link>
    );
}

/** What the rows of a list start with. */
const LEADS = {
    person: <Skeleton className="size-9 rounded-full" />,
    document: <Skeleton className="h-10 w-8" />,
    issue: <Skeleton className="h-10 w-1.5" />,
    none: null,
};
type Lead = keyof typeof LEADS;

/** A `CardList` still loading. */
export function CardListSkeleton({ lead }: { lead: Lead }) {
    return (
        <Loading className="max-h-96 min-h-0 flex-1 overflow-hidden border-t border-table-line xl:max-h-none">
            <CardRowSkeletons count={6} lead={lead} />
        </Loading>
    );
}

export function CardRowSkeletons({ count, lead }: { count: number; lead: Lead }) {
    return Array.from({ length: count }, (_, index) => (
        <div
            key={index}
            aria-hidden="true"
            className="flex h-17.75 items-center gap-3.5 border-b border-table-line px-5.5 last:border-b-0 max-md:px-4"
        >
            {LEADS[lead]}
            <Skeleton className="h-6 w-3/5" />
        </div>
    ));
}
