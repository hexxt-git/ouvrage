import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@ouvrage/ui/cn";
import { Wordmark } from "@/components/brand/wordmark";

/** Each route mounts its own Frame: this keeps the wordmark's entrance to the first one after a load. */
let markDrawn = false;

/**
 * The sign-in and onboarding shell: a card on the steel ground with the wordmark beneath it. Their
 * sizes depend on the window alone, so the wordmark stays put from one page to the next. When the
 * window leaves the card under 37rem, the wordmark sinks below its edge, down to a quarter showing; content
 * that still doesn't fit scrolls inside the card.
 */
export function Frame({ children, className }: { children: ReactNode; className?: string }) {
    const [animateMark] = useState(() => !markDrawn);
    useEffect(() => {
        markDrawn = true;
    }, []);

    return (
        <div className="flex h-dvh flex-col gap-2.5 overflow-hidden p-2.5 pb-0">
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-card border border-line-strong bg-surface">
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
                    {/* Its own clipping keeps the decoration from adding to the scroll height. */}
                    <div className={cn("relative flex shrink-0 grow flex-col overflow-hidden", className)}>
                        {children}
                    </div>
                </div>
            </div>
            {/* --mark is the wordmark's full height, 12.62% of its width, and its margin. */}
            <div className="h-[clamp(var(--mark)*0.24,100dvh-38.25rem,var(--mark))] shrink-0 overflow-hidden [--mark:calc((100vw-1.25rem)*0.1262+0.625rem)]">
                <Wordmark animated={animateMark} className="mb-2.5" />
            </div>
        </div>
    );
}
