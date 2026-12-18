import { useEffect, useState } from "react";

/** Counts down to zero once a second; restarting sets it back to the full wait. */
export function useCooldown(seconds: number) {
    const [left, setLeft] = useState(seconds);
    useEffect(() => {
        if (left <= 0) return;
        const timer = setTimeout(() => setLeft(left - 1), 1000);
        return () => clearTimeout(timer);
    }, [left]);
    return [left, () => setLeft(seconds)] as const;
}
