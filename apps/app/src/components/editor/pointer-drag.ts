import type { PointerEvent as ReactPointerEvent } from "react";

/** How far the pointer goes before a press is a drag. */
const THRESHOLD = 4;
/** How near the edge of what scrolls the pointer makes it scroll, and by how much at most in a frame. */
const EDGE = 56;
const SPEED = 14;

type Drag = {
    /** What scrolls along as the pointer nears its edges. */
    scroller?: HTMLElement | null;
    cursor?: string;
    onStart?: () => void;
    onMove: (event: PointerEvent) => void;
    /** False when the drag was given up, with Escape or by the browser. */
    onEnd: (dropped: boolean) => void;
};

/** The box the text scrolls in. */
export function scrollerOf(element: HTMLElement): HTMLElement | null {
    let box = element.parentElement;
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    return box;
}

/** Follows the pointer from a press until it is let go. A press that doesn't move stays a press. */
export function startDrag(
    press: ReactPointerEvent,
    { scroller, cursor = "grabbing", onStart, onMove, onEnd }: Drag,
) {
    if (press.button !== 0) return;
    const { clientX, clientY, pointerId } = press;
    const listening = new AbortController();
    let last: PointerEvent | undefined;
    let dragging = false;
    let frame = 0;

    function scroll() {
        frame = requestAnimationFrame(scroll);
        if (!scroller || !last) return;
        const { top, bottom } = scroller.getBoundingClientRect();
        const past = Math.max(0, top + EDGE - last.clientY) || Math.min(0, bottom - EDGE - last.clientY);
        if (!past) return;
        const before = scroller.scrollTop;
        scroller.scrollTop -= Math.sign(past) * Math.ceil((Math.min(Math.abs(past), EDGE) / EDGE) * SPEED);
        if (scroller.scrollTop !== before) onMove(last);
    }
    function end(dropped: boolean) {
        listening.abort();
        cancelAnimationFrame(frame);
        if (!dragging) return;
        document.documentElement.style.cursor = "";
        document.documentElement.style.userSelect = "";
        onEnd(dropped);
        // The press would otherwise count as a click on what it started from.
        const swallow = (event: Event) => event.stopPropagation();
        addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => removeEventListener("click", swallow, { capture: true }), 0);
    }
    const options = { signal: listening.signal };
    addEventListener(
        "pointermove",
        (event) => {
            if (event.pointerId !== pointerId) return;
            last = event;
            if (!dragging) {
                if (Math.hypot(event.clientX - clientX, event.clientY - clientY) < THRESHOLD) return;
                dragging = true;
                document.documentElement.style.cursor = cursor;
                document.documentElement.style.userSelect = "none";
                onStart?.();
                frame = requestAnimationFrame(scroll);
            }
            onMove(event);
        },
        options,
    );
    addEventListener("pointerup", (event) => event.pointerId === pointerId && end(true), options);
    addEventListener("pointercancel", () => end(false), options);
    addEventListener(
        "keydown",
        (event) => {
            if (event.key !== "Escape" || !dragging) return;
            event.preventDefault();
            event.stopPropagation();
            end(false);
        },
        { ...options, capture: true },
    );
}
