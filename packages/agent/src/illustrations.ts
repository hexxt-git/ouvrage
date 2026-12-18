import { PENDING_IMAGE, type ImageExtension, type Locale } from "@ouvrage/shared";
import type { ImageShelf, RunOptions } from "./contract.js";
import { IMAGE_SHAPES, type Draw, type ImageShape } from "./draw-image.js";

/** What every image is, whoever asks for it. */
export const IMAGE_RULES = `An image shows what words can't: how a place, a building or an object should look ("scene"), or a process, an arrangement or the layout of a screen ("drawing"). Never draw a logo, a seal, a signature, a real person, a map, a plan to scale, or a chart of figures. It only illustrates: what binds is in the text, so nothing may stand in an image alone, and an image never shows something the document doesn't say.
Describe an image completely, in English, for someone who knows nothing of the document: what is in it, where, the materials, the setting in Algeria, the viewpoint. For a drawing, list each box and each arrow from which to which, at most 7 boxes, and give each label in double quotes, one to three words in the language of the document.`;

export type ImageRequest = {
    kind: "scene" | "drawing";
    shape: ImageShape;
    /** In the language of the document. */
    caption: string;
    description: string;
    /** The address of the image to change. */
    from?: string;
};

const STYLE: Record<ImageRequest["kind"], string> = {
    scene: "Realistic, sober, natural light, like an architect's or an engineer's visualisation. No text, no caption, no logo, no watermark.",
    drawing:
        "Flat technical drawing on a plain white background, even dark blue and grey lines, a plain sans-serif. The only words in it are those in double quotes, spelled exactly so. No title, no shadow, no decoration, no watermark.",
};
const FORMAT: Record<ImageRequest["kind"], ImageExtension> = { scene: "jpg", drawing: "png" };

const NOT_BINDING: Record<Locale, string> = {
    en: "AI-generated illustration, not binding",
    fr: "illustration générée par IA, non contractuelle",
};

const IMAGE = /!\[((?:\\.|[^\]\\])*)\]\(\s*([^()\s]+)((?:\s+"[^"\n]*")?)\s*\)/g;
const captionText = (text: string) =>
    text
        .replace(/[[\]\\\n]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

/** Draws images and stores them. Only those it made, and those of the text it was given, may stand in what is written. */
export class Illustrations {
    #draw: Draw;
    #shelf: ImageShelf;
    #known = new Set<string>();
    #left: number;
    #options: RunOptions;

    constructor(draw: Draw, shelf: ImageShelf, most: number, options: RunOptions) {
        this.#draw = draw;
        this.#shelf = shelf;
        this.#left = most;
        this.#options = options;
    }

    allow(markdown: string) {
        for (const [, , address] of markdown.matchAll(IMAGE)) this.#known.add(address!);
    }
    has = (address: string) => this.#known.has(address);

    /** Without the images nobody has: an address the model made up. */
    settle(markdown: string): string {
        return markdown.replace(IMAGE, (image, _, address: string) => (this.has(address) ? image : ""));
    }

    /** The image as Markdown. `language` is the document's. */
    async make({ kind, shape, caption, description, from }: ImageRequest, language: Locale): Promise<string> {
        if (this.#left-- <= 0) throw new Error("No more images can be made in this run.");
        const { signal, onUsage } = this.#options;
        const original = from ? await this.#shelf.open(from) : null;
        if (from && !original) throw new Error(`There is no image at ${from}.`);
        const extension = FORMAT[kind];
        const bytes = await this.#draw({
            prompt: `${original ? "Change the image given, and keep everything else in it as it is: " : ""}${description.trim()}\n\n${STYLE[kind]}`,
            shape,
            extension,
            ...(original && { from: original }),
            signal,
            onUsage,
        });
        signal?.throwIfAborted();
        const address = await this.#shelf.keep(bytes, extension);
        this.#known.add(address);
        const said = captionText(caption)
            .replace(/\s*\((?:AI-generated|illustration générée)[^)]*\)$/i, "")
            .replace(/[.\s]+$/, "");
        return `![${[said, `(${NOT_BINDING[language]})`].filter(Boolean).join(" ")}](${address})`;
    }
}

const REQUEST = /^[ \t]*```image[ \t]*\n([\s\S]*?)(?:^[ \t]*```[ \t]*$|(?![\s\S]))/gm;
const FIELD = /^\s*(kind|shape|caption)\s*:\s*(.*)$/i;

/** How a run that writes a whole document asks for images: in the text, where each belongs. */
export const REQUEST_FORM = `To put an image in a section, write this where it belongs, between two paragraphs:
\`\`\`image
kind: scene or drawing
shape: wide, square or tall
caption: what it shows, in the language of the document

The description, in English.
\`\`\``;

function readRequest(written: string): ImageRequest {
    const lines = written.split("\n");
    const said: Record<string, string> = {};
    let at = 0;
    for (; at < lines.length; at++) {
        const [, name, value] = FIELD.exec(lines[at]!) ?? [];
        if (name) said[name.toLowerCase()] = value!.trim();
        else if (lines[at]!.trim()) break;
    }
    return {
        kind: /scene/i.test(said.kind ?? "") ? "scene" : "drawing",
        shape: (Object.keys(IMAGE_SHAPES) as ImageShape[]).find((shape) => shape === said.shape) ?? "wide",
        caption: said.caption ?? "",
        description: lines.slice(at).join("\n").trim(),
    };
}

export const withoutRequests = (markdown: string) => markdown.replace(REQUEST, "");

/** The text as it can be shown before its images are drawn. */
export const withPlaceholders = (markdown: string) =>
    markdown.replace(REQUEST, (_, written: string, at: number) => {
        const { caption } = readRequest(written);
        return `![${captionText(caption)}](${PENDING_IMAGE}${at})`;
    });

/**
 * The text with its images drawn, all at once. One that can't be made is left out: a document is worth more than its
 * pictures.
 */
export async function drawRequests(
    markdown: string,
    images: Illustrations,
    language: Locale,
    signal?: AbortSignal,
): Promise<string> {
    const made = await Promise.all(
        [...markdown.matchAll(REQUEST)].map(([, written]) => {
            const request = readRequest(written!);
            return request.description ? images.make(request, language).catch(() => "") : "";
        }),
    );
    signal?.throwIfAborted();
    return markdown
        .replace(REQUEST, () => made.shift()!)
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}
