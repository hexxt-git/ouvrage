import { useSyncExternalStore } from "react";

/** As wide as Tailwind's `max-md`, for what a class can't change. */
export const PHONE = "(max-width: 767.98px)";
export const TOUCH = "(pointer: coarse)";

export const useMedia = (query: string) =>
    useSyncExternalStore(
        (listener) => {
            const media = matchMedia(query);
            media.addEventListener?.("change", listener);
            return () => media.removeEventListener?.("change", listener);
        },
        () => matchMedia(query).matches,
    );
