import type { ReactNode } from "react";
import { Icon, type IconName } from "@ouvrage/ui/icon";

/** The Figma step title: a raised tile with an icon beside a large heading. */
export function StepHeader({
    title,
    lede,
    id,
    icon = "document-flowchart",
}: {
    title: string;
    lede?: ReactNode;
    id?: string;
    icon?: IconName;
}) {
    return (
        <div className="flex flex-col gap-3">
            <div data-enter className="flex items-center gap-3">
                {/* The edge is the outer span showing through: hard along the bottom, fading up the sides. */}
                <span
                    aria-hidden="true"
                    className="flex h-12.5 w-12.75 shrink-0 rounded-[13px] bg-linear-to-b from-raised from-35% to-tile-edge p-[1.25px] pt-0"
                >
                    <span className="flex flex-1 items-center justify-center rounded-[12px] bg-linear-to-b from-raised to-hover">
                        <Icon name={icon} className="bg-linear-to-b from-tile-ink to-tile-ink-deep" />
                    </span>
                </span>
                <h1
                    id={id}
                    tabIndex={-1}
                    className="font-display text-[28px] leading-tight font-semibold tracking-[-0.01em] text-ink outline-none"
                >
                    {title}
                </h1>
            </div>
            {lede && (
                <p data-enter className="max-w-150 text-body font-medium text-muted">
                    {lede}
                </p>
            )}
        </div>
    );
}
