import { cn } from "@ouvrage/ui/cn";
import papers from "@/assets/papers.avif";
import { SteelBlocks } from "./steel-blocks";

/**
 * A steel banner's blocks, and the sheets that rise out of its top but stop at its bottom. Put it first in a
 * `relative` panel; `className` moves the top of the sheets, for a banner with less room above it.
 */
export function BannerArt({ className }: { className?: string }) {
    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <SteelBlocks />
            <div
                className={cn(
                    "absolute inset-x-0 -top-28 bottom-0 hidden overflow-hidden rounded-b-panel xl:block",
                    className,
                )}
            >
                <img
                    src={papers}
                    decoding="async"
                    loading="lazy"
                    alt=""
                    width={1024}
                    height={1024}
                    className="absolute top-4.5 -right-12.5 size-115 max-w-none brightness-105 dark:brightness-100"
                />
            </div>
        </div>
    );
}
