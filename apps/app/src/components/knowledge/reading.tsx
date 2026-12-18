import type { ReactNode } from "react";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Loading } from "@/components/common/loading";

const asideClass =
    "relative flex shrink-0 flex-col gap-6 border-table-line font-display max-lg:border-t max-lg:pt-6 lg:w-76 lg:overflow-y-auto lg:border-s lg:ps-7";

/** A text to read, and what is known of it beside. */
export function Reading({ aside, children }: { aside: ReactNode; children: ReactNode }) {
    return (
        <div className="flex min-h-0 flex-1 gap-7 max-lg:flex-col max-lg:overflow-y-auto">
            <article className="relative min-w-0 lg:-mb-7 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                <div className="mx-auto flex max-w-[44rem] flex-col gap-6 lg:pb-14">{children}</div>
            </article>
            <aside className={asideClass}>{aside}</aside>
        </div>
    );
}

export function ReadingSkeleton() {
    return (
        <Loading className="flex min-h-0 flex-1 gap-7 overflow-hidden">
            <div className="flex-1">
                <div className="mx-auto flex max-w-[44rem] flex-col gap-4">
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-2/3" />
                    <Skeleton className="mt-6 h-7 w-60" />
                    {["w-full", "w-11/12", "w-full", "w-4/5"].map((width, index) => (
                        <Skeleton key={index} className={width} />
                    ))}
                    <Skeleton className="mt-6 h-7 w-44" />
                    {["w-full", "w-10/12", "w-3/5"].map((width) => (
                        <Skeleton key={width} className={width} />
                    ))}
                </div>
            </div>
            <div className={cn(asideClass, "max-lg:hidden")}>
                {["w-32", "w-40", "w-24"].map((width) => (
                    <div key={width} className="flex flex-col gap-2">
                        <Skeleton className="h-3.5 w-16" />
                        <Skeleton className={width} />
                    </div>
                ))}
            </div>
        </Loading>
    );
}

export const Lede = ({ children }: { children: ReactNode }) => (
    <p className="font-display text-xl leading-7.5 font-medium text-pretty text-ink-soft">{children}</p>
);

/** One thing known of the text. */
export function Fact({ name, children }: { name: string; children: ReactNode }) {
    return (
        <section className="flex flex-col gap-1">
            <h2 className="text-help font-semibold text-muted">{name}</h2>
            <div className="text-[15px] leading-5.5 font-medium wrap-anywhere text-ink">{children}</div>
        </section>
    );
}

/** Something to know before reading on. */
export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
    return (
        <div className="flex items-center gap-3 rounded-card border border-table-line bg-raised px-4.5 py-3.5 font-display text-[15px] leading-5.5 font-medium text-ink">
            <Icon name="info" className="size-5 shrink-0 text-muted" />
            <p className="flex-1">{children}</p>
            {action}
        </div>
    );
}
