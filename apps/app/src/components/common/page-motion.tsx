import { useLayoutEffect, type ReactNode, type RefObject } from "react";

const LEAVE_MS = 240;
const ENTER_MS = 560;
const STAGGER_MS = 50;
/** The last part starts by then, however many there are. */
const STAGGER_TOTAL_MS = 450;

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Fades the whole page out upwards and leaves it hidden and inert; `cancel` brings it back. */
export function leavePage(page: HTMLElement) {
    page.inert = true;
    const animation = page.animate(
        { opacity: 0, transform: reducedMotion() ? "none" : "translateY(-28px)" },
        { duration: LEAVE_MS, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" },
    );
    return {
        finished: animation.finished,
        cancel: () => {
            page.inert = false;
            animation.cancel();
        },
    };
}

/**
 * One screen of a flow. On mount its parts rise in one after the other, in document order: each
 * element marked `data-enter`, and each child of one marked `data-enter-each`. Give it a `key` so
 * that every screen mounts anew.
 */
export function StaggeredPage({
    ref,
    children,
}: {
    ref: RefObject<HTMLDivElement | null>;
    children: ReactNode;
}) {
    // Layout effect: the parts must be hidden before the first paint.
    useLayoutEffect(() => {
        if (reducedMotion()) return;
        const parts = [...ref.current!.querySelectorAll("[data-enter], [data-enter-each] > *")];
        const stagger = Math.min(STAGGER_MS, STAGGER_TOTAL_MS / parts.length);
        const animations = parts.map((part, index) =>
            part.animate(
                [
                    { opacity: 0, transform: "translateY(18px)" },
                    { opacity: 1, transform: "none" },
                ],
                {
                    duration: ENTER_MS,
                    delay: index * stagger,
                    easing: "cubic-bezier(0.16, 1, 0.3, 1)",
                    fill: "backwards",
                },
            ),
        );
        return () => animations.forEach((animation) => animation.cancel());
    }, [ref]);

    return (
        <div ref={ref} className="w-full scroll-mt-20">
            {children}
        </div>
    );
}
