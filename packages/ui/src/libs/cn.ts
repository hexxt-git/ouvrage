import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** Knows the theme's text sizes and radii, so `text-control` and `text-ink` are not merged as two colours. */
const twMerge = extendTailwindMerge({
    extend: {
        theme: {
            text: [
                "title",
                "title-fit",
                "heading",
                "subtitle",
                "nav",
                "body",
                "label",
                "control",
                "button",
                "help",
            ],
            shadow: ["float"],
            radius: ["button", "control", "card", "panel"],
            spacing: ["page"],
        },
    },
});

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}
