import type { ReactNode } from "react";
import { Skeleton } from "@ouvrage/ui/skeleton";

/** On a phone the actions share the title's line as far as they fit, each on its own. */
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
        <header className="flex flex-wrap items-center justify-between gap-4 max-md:gap-3">
            <div className="flex flex-col gap-1.5 max-md:min-w-0 max-md:flex-1">
                <h1 className="font-display text-heading font-bold text-ink max-md:text-[1.625rem] max-md:leading-8">
                    {title}
                </h1>
                {subtitle && (
                    <div className="font-display text-subtitle font-medium text-muted tabular-nums max-md:hidden">
                        {subtitle}
                    </div>
                )}
            </div>
            {actions && (
                <div className="flex max-w-full flex-wrap items-center gap-2.5 max-md:contents">
                    {actions}
                </div>
            )}
        </header>
    );
}

/** As tall as a header with a subtitle. */
export function PageHeaderSkeleton() {
    return (
        <div className="flex h-16.25 flex-col justify-between py-1 max-md:h-12">
            <Skeleton className="h-8 w-72 max-w-full" />
            <Skeleton className="w-48 max-md:hidden" />
        </div>
    );
}
