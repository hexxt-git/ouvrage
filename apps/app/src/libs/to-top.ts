/** Brings a part of what scrolls to its top, past the space above it. */
export function toTop(scroller: HTMLElement, target: Element | null | undefined, smooth = true) {
    if (!target) return;
    scroller.scrollTo({
        top:
            scroller.scrollTop +
            target.getBoundingClientRect().top -
            scroller.getBoundingClientRect().top -
            16,
        behavior: smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant",
    });
}
