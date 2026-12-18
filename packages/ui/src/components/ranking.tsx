import { createParts } from "@ui-sdk/react/primitive";
import { cn } from "../libs/cn";
import { ranking, type RankingOptions } from "../libs/ranking";
import { Icon } from "./icon";

const parts = createParts(ranking, {
    root: "ol",
    item: "li",
    grip: "button",
    up: "button",
    down: "button",
});

const moveClass = cn(
    "flex size-8 cursor-pointer items-center justify-center rounded-button text-muted outline-none transition-colors",
    "hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ring aria-disabled:cursor-default aria-disabled:opacity-30",
);

export type RankingLabels = { grip: string; up: string; down: string };

/** Items in order, the first on top. Rows drag; each also has a grip for the keys and two arrows. */
export function Ranking({
    labels,
    className,
    "aria-label": label,
    ...options
}: RankingOptions & {
    /** Names for a row's three controls; they get the item's name. */
    labels: (item: string) => RankingLabels;
    className?: string;
    "aria-label": string;
}) {
    return (
        <parts.Root aria-label={label} className={cn("flex flex-col gap-2", className)} {...options}>
            {({ order }) =>
                order.map((item, index) => {
                    const names = labels(item);
                    return (
                        <parts.Item
                            key={item}
                            value={item}
                            className={cn(
                                "flex h-12 cursor-grab items-center gap-1 rounded-button border border-edge bg-surface ps-1 pe-1.5 font-display transition-colors select-none hover:bg-raised",
                                "data-moving:border-link data-moving:bg-raised",
                                "data-dragging:relative data-dragging:z-1 data-dragging:cursor-grabbing data-dragging:[translate:0_var(--drag-y,0)]",
                            )}
                        >
                            <parts.Grip
                                value={item}
                                aria-label={names.grip}
                                className="flex h-9 w-7 cursor-grab items-center justify-center rounded-button text-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                <Icon name="grip" />
                            </parts.Grip>
                            <span
                                className={cn(
                                    "w-6 text-center text-[15px] font-semibold text-muted tabular-nums",
                                    index === 0 && "text-ink",
                                )}
                            >
                                {index + 1}
                            </span>
                            <span className="min-w-0 flex-1 truncate ps-1.5 text-[15px] font-semibold text-ink">
                                {item}
                            </span>
                            <parts.Up value={item} aria-label={names.up} className={moveClass}>
                                <Icon name="chevron-down" className="rotate-180" />
                            </parts.Up>
                            <parts.Down value={item} aria-label={names.down} className={moveClass}>
                                <Icon name="chevron-down" />
                            </parts.Down>
                        </parts.Item>
                    );
                })
            }
        </parts.Root>
    );
}
