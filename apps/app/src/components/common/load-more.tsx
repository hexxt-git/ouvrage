import { useEffect, useEffectEvent, useRef } from "react";

/**
 * Put it last in a list that scrolls: it asks for the next page a little before the end comes into view.
 * `loaded` is how many entries there are, so that a page too short to push it out of view asks again.
 */
export function LoadMore({ loaded, onReach }: { loaded: number; onReach: () => void }) {
    const ref = useRef<HTMLLIElement>(null);
    const reach = useEffectEvent(onReach);
    useEffect(() => {
        const element = ref.current!;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some(({ isIntersecting }) => isIntersecting)) reach();
            },
            { root: element.parentElement, rootMargin: "0px 0px 400px" },
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, [loaded]);
    return <li ref={ref} aria-hidden="true" className="col-span-full h-px" />;
}
