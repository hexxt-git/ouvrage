import { cn } from "../libs/cn";

/** A pulsing block where content is loading. Size it like what it stands for, so nothing moves when that arrives. */
export function Skeleton({ className }: { className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                "block h-4 shrink-0 animate-skeleton rounded-sm bg-graphite/10 motion-reduce:animate-none",
                className,
            )}
        />
    );
}
