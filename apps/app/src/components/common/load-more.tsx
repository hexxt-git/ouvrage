import { useEffect, useEffectEvent, useRef } from "react";

/**
 * Put it last in a list that scrolls: it asks for the next page a little before the end comes into view.
 * `loaded` is how many entries there are, so that a page too short to push it out of view asks again. `row` makes it
 * the last row of a `Table`.
 */
export function LoadMore({
    loaded,
    onReach,
    row = false,
}: {
    loaded: number;
    onReach: () => void;
    row?: boolean;
}) {
    const ref = useRef<HTMLElement | null>(null);
    const hold = (element: HTMLElement | null) => {
        ref.current = element;
    };
    const reach = useEffectEvent(onReach);
    useEffect(() => {
        const element = ref.current!;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some(({ isIntersecting }) => isIntersecting)) reach();
            },
            { root: (element.closest("table") ?? element).parentElement, rootMargin: "0px 0px 400px" },
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, [loaded]);
    if (row) return <tr ref={hold} aria-hidden="true" className="h-px" />;
    return <li ref={hold} aria-hidden="true" className="col-span-full h-px" />;
}
