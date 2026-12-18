import { useEffect, useRef } from "react";

const EASE = 0.07;

/**
 * Writes the pointer's position over the window's right half to `--px` and `--py` (each -1 to 1,
 * eased) on the returned element, for CSS to move layers by; on the left half both ease back to 0. Off for touch and reduced motion. Writes the style
 * directly each frame: no React render per pointer move.
 */
export function useParallax<T extends HTMLElement>(enabled = true) {
    const ref = useRef<T>(null);

    useEffect(() => {
        const element = ref.current;
        if (!element || !enabled) return;
        if (!matchMedia("(pointer: fine)").matches) return;
        const reduced = matchMedia("(prefers-reduced-motion: reduce)");
        if (reduced.matches) return;

        let targetX = 0;
        let targetY = 0;
        let x = 0;
        let y = 0;
        let frame = 0;

        const tick = () => {
            x += (targetX - x) * EASE;
            y += (targetY - y) * EASE;
            element.style.setProperty("--px", x.toFixed(4));
            element.style.setProperty("--py", y.toFixed(4));
            frame = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.0005 ? requestAnimationFrame(tick) : 0;
        };
        const follow = (nextX: number, nextY: number) => {
            targetX = nextX;
            targetY = nextY;
            if (!frame) frame = requestAnimationFrame(tick);
        };
        const move = (event: PointerEvent) => {
            const half = innerWidth / 2;
            if (event.clientX < half) return follow(0, 0);
            follow(((event.clientX - half) / half) * 2 - 1, (event.clientY / innerHeight) * 2 - 1);
        };
        const leave = () => follow(0, 0);

        addEventListener("pointermove", move);
        document.documentElement.addEventListener("pointerleave", leave);
        return () => {
            removeEventListener("pointermove", move);
            document.documentElement.removeEventListener("pointerleave", leave);
            cancelAnimationFrame(frame);
        };
    }, [enabled]);

    return ref;
}
