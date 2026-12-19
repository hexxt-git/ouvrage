import type { ReactNode } from "react";
import { cn } from "@ouvrage/ui/cn";
import { IconButton } from "@ouvrage/ui/icon-button";

export const settleButton = "h-8 px-3 text-sm tracking-normal";

/**
 * Under the passage it is about: what there is to decide, and the buttons that do. They share a line when the words
 * fit beside the buttons; otherwise the words take the whole width and the buttons go under them.
 */
export function SettleLine({
    about,
    actions,
    className,
    children,
}: {
    about: ReactNode;
    actions: ReactNode;
    className?: string;
    /** On a line of its own, under both. */
    children?: ReactNode;
}) {
    return (
        <div
            className={cn(
                "-mx-3 flex flex-wrap items-center gap-x-3.5 gap-y-2 rounded-button bg-band py-2 ps-3 pe-2 font-display text-sm leading-5 font-medium text-ink-soft",
                className,
            )}
        >
            <div className="min-w-0 flex-[999_1_auto]">{about}</div>
            <div className="flex min-w-0 flex-auto flex-wrap items-center justify-end gap-1.5">{actions}</div>
            {children}
        </div>
    );
}

/** To the one before and the one after, with which one this is. */
export function Steps({
    label,
    previous,
    next,
    shortcuts = false,
    onStep,
}: {
    label: string;
    previous: string;
    next: string;
    /** Alt and the arrows do the same. */
    shortcuts?: boolean;
    onStep: (step: 1 | -1) => void;
}) {
    return (
        <span className="me-auto flex items-center">
            <span className="pe-1 text-[13px] whitespace-nowrap text-muted tabular-nums">{label}</span>
            <IconButton
                icon="arrow-up"
                side="top"
                label={previous}
                shortcut={shortcuts ? "Alt ↑" : undefined}
                className="size-8"
                onClick={() => onStep(-1)}
            />
            <IconButton
                icon="arrow-up"
                side="top"
                iconClassName="rotate-180"
                label={next}
                shortcut={shortcuts ? "Alt ↓" : undefined}
                className="size-8"
                onClick={() => onStep(1)}
            />
        </span>
    );
}
