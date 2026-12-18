import { useLayoutEffect, useRef } from "react";
import { cn } from "@ouvrage/ui/cn";
import wordmark from "@/assets/wordmark.svg?raw";

const RISE = 60;
const DURATION_MS = 900;
const STAGGER_MS = 115;
// The halves of V and A only abut, a hair apart; real letter gaps are 18 units or more.
const JOIN_GAP = 2;
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

/** Groups the file's shapes into letters: shapes whose horizontal extents overlap or touch share a letter. */
function letters(paths: SVGPathElement[]) {
    const groups: { end: number; paths: SVGPathElement[] }[] = [];
    for (const { path, box } of paths
        .map((path) => ({ path, box: path.getBBox() }))
        .sort((a, b) => a.box.x - b.box.x)) {
        const last = groups.at(-1);
        if (last && box.x < last.end + JOIN_GAP) {
            last.paths.push(path);
            last.end = Math.max(last.end, box.x + box.width);
        } else groups.push({ end: box.x + box.width, paths: [path] });
    }
    return groups.map((group) => group.paths);
}

/**
 * The OUVRAGE wordmark at the width it is given, in the theme's `mark` colour (CSS `fill` beats the
 * file's fill attributes). `animated` slides and fades the letters in one by one, left to right.
 */
export function Wordmark({ className, animated = false }: { className?: string; animated?: boolean }) {
    const ref = useRef<HTMLSpanElement>(null);

    // Layout effect: the letters must be hidden before the first paint, or the word flashes in full.
    useLayoutEffect(() => {
        const svg = ref.current?.querySelector("svg");
        if (!svg || !animated || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const animations = letters([...svg.querySelectorAll("path")]).flatMap((paths, index) =>
            paths.map((path) =>
                path.animate(
                    [
                        { opacity: 0, transform: `translateY(${RISE}px)` },
                        { opacity: 1, transform: "none" },
                    ],
                    { duration: DURATION_MS, delay: index * STAGGER_MS, easing: EASE, fill: "both" },
                ),
            ),
        );
        return () => animations.forEach((animation) => animation.cancel());
    }, [animated]);

    return (
        <span
            ref={ref}
            aria-hidden="true"
            className={cn(
                "block w-full overflow-hidden text-mark [&_path]:fill-current [&_svg]:h-auto [&_svg]:w-full",
                className,
            )}
            dangerouslySetInnerHTML={{ __html: wordmark }}
        />
    );
}
