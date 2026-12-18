import type { ReactNode } from "react";
import { Skeleton } from "@ouvrage/ui/skeleton";

export function PageHeader({
    title,
    subtitle,
    actions,
}: {
    title: string;
    /** May be a skeleton while what it counts loads. */
    subtitle?: ReactNode;
    actions?: ReactNode;
}) {
    return (
        <header className="rise flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-1.5">
                <h1 className="font-display text-heading font-bold text-ink">{title}</h1>
                {subtitle && (
                    <div className="font-display text-subtitle font-medium text-muted tabular-nums">
                        {subtitle}
                    </div>
                )}
            </div>
            {actions && <div className="flex max-w-full flex-wrap items-center gap-2.5">{actions}</div>}
        </header>
    );
}

/** As tall as a header with a subtitle. */
export function PageHeaderSkeleton() {
    return (
        <div className="flex h-16.25 flex-col justify-between py-1">
            <Skeleton className="h-8 w-72 max-w-full" />
            <Skeleton className="w-48" />
        </div>
    );
}
