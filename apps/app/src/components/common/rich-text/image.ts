import { Node } from "@tiptap/react";
import { readImageAddress } from "@ouvrage/shared";

export type ImageAttrs = { src: string; alt: string; width: number | null; title: string | null };

/** In front of the id an image has in the text until it is stored. Nothing written as Markdown ever holds one. */
export const PENDING = "pending:";
export const isUnstored = (src: string) => /^(?:pending|data|blob):/i.test(src);

/** The same address without our own origin, which a copied image carries. */
const ownAddress = (src: string) => {
    const { origin } = globalThis.location ?? {};
    return origin && src.startsWith(`${origin}/`) ? src.slice(origin.length) : src;
};

/**
 * An image in a line of text, as in Markdown: alone in its paragraph, or in a cell. One that isn't stored in Ouvrage is
 * never fetched, since loading it would tell its site who reads what.
 */
export const Image = Node.create({
    name: "image",
    group: "inline",
    inline: true,
    draggable: false,
    addAttributes: () => ({
        src: { default: "" },
        alt: { default: "" },
        width: { default: null },
        title: { default: null },
    }),
    parseHTML: () => [
        {
            tag: "img",
            getAttrs: (element) => {
                const src = ownAddress(element.getAttribute("data-src") ?? element.getAttribute("src") ?? "");
                if (!src || /^(?:file|blob):/i.test(src)) return false;
                const width =
                    readImageAddress(src) && Number.parseInt(element.getAttribute("width") ?? "", 10);
                return { src, alt: element.getAttribute("alt") ?? "", width: width || null, title: null };
            },
        },
    ],
    renderHTML: ({ node }) => {
        const { src, alt, width } = node.attrs as ImageAttrs;
        return ["img", readImageAddress(src) ? { src, alt, width } : { "data-src": src, alt }];
    },
});
