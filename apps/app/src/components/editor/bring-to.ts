/** How far down the window, as a share of it, something is brought, and how much further it is left alone. */
const LEVEL = 0.28;
const EASE = 0.32;

/** Scrolls what is looked for into the part of the window that is read, unless it is there already. */
export function bringTo(scroller: HTMLElement | null, target: Element | null | undefined, level = LEVEL) {
    if (!scroller || !target) return;
    const top = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    const at = top / scroller.clientHeight;
    if (level === LEVEL && at > LEVEL / 3 && at < LEVEL + EASE) return;
    scroller.scrollTo({
        top: scroller.scrollTop + top - scroller.clientHeight * level,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
}
