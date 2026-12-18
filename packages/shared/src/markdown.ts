/**
 * A document is GitHub Flavored Markdown. What that can't hold is written so that it still reads well anywhere else:
 *
 * - An image is `![Caption](/api/images/<workspace>/<file>.png "width 320")`. The address never expires and opens for
 *   the members of the workspace only. The width is in pixels, for a text `TEXT_WIDTH` pixels wide.
 * - A table's settings are in a comment on the line above it: `<!-- table: widths 120 auto 240, no header -->`.
 *   Widths are in the same pixels. A table without a header keeps GFM's header row, empty.
 * - A line break in a cell is `<br>`. A line that starts with `- `, `1. ` or `- [ ] ` is a list's item, two spaces
 *   further in for each level.
 * - A callout is GitHub's: a quote whose first line is `[!NOTE]`, or another of `CALLOUTS`.
 * - Blank lines beyond the first are empty paragraphs: two more for each.
 */

/** How wide the text is in the editor, in pixels: widths in a document are shares of it. */
export const TEXT_WIDTH = 632;

export const CALLOUTS = ["note", "important", "warning"] as const;
export type Callout = (typeof CALLOUTS)[number];

/** GitHub's other two read as the nearest of ours. */
const CALLOUT_NAMES: Record<string, Callout> = {
    note: "note",
    tip: "note",
    important: "important",
    warning: "warning",
    caution: "warning",
};
const CALLOUT = /^\[!([a-z]+)\][ \t]*(?:\n|$)/i;

/** The callout a quote's text starts with, and the text left without it. */
export function readCallout(text: string): { callout: Callout; rest: string } | null {
    const [mark, name] = CALLOUT.exec(text) ?? [];
    const callout = name && CALLOUT_NAMES[name.toLowerCase()];
    return callout ? { callout, rest: text.slice(mark!.length) } : null;
}
export const writeCallout = (callout: Callout) => `[!${callout.toUpperCase()}]`;

export type TableSettings = {
    /** One for each column, in pixels; null shares what the others leave. Empty when no column has one. */
    widths: (number | null)[];
    header: boolean;
};
const SETTINGS = /^\s*<!--\s*table:\s*([^>]*?)\s*-->\s*$/;

/** What a comment says of the table under it; null for any other comment. */
export function readTableSettings(comment: string): TableSettings | null {
    const said = SETTINGS.exec(comment)?.[1];
    if (said === undefined) return null;
    const widths = /\bwidths((?:\s+(?:\d+|auto))+)/.exec(said)?.[1] ?? "";
    return {
        widths: widths
            .split(/\s+/)
            .filter(Boolean)
            .map((width) => (width === "auto" ? null : Number(width))),
        header: !/\bno header\b/.test(said),
    };
}

/** Null when there is nothing to say. */
export function writeTableSettings({ widths, header }: TableSettings): string | null {
    const said = [
        widths.some((width) => width !== null) &&
            `widths ${widths.map((width) => (width === null ? "auto" : Math.round(width))).join(" ")}`,
        !header && "no header",
    ].filter(Boolean);
    return said.length ? `<!-- table: ${said.join(", ")} -->` : null;
}

export const IMAGE_TYPES = { png: "image/png", jpg: "image/jpeg" } as const;
export type ImageExtension = keyof typeof IMAGE_TYPES;
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;

const IMAGE_ADDRESS = /^\/api\/images\/([\w-]{1,100})\/([0-9a-f-]{36})\.(png|jpg)$/;

export type StoredImage = { organizationId: string; id: string; extension: ImageExtension };

/** The image an address leads to; null for one that isn't stored in Ouvrage. */
export function readImageAddress(address: string): StoredImage | null {
    const [, organizationId, id, extension] = IMAGE_ADDRESS.exec(address) ?? [];
    return organizationId && id ? { organizationId, id, extension: extension as ImageExtension } : null;
}
export const imageAddress = ({ organizationId, id, extension }: StoredImage) =>
    `/api/images/${organizationId}/${id}.${extension}`;

/** In front of what stands for an image in a draft until it is drawn. */
export const PENDING_IMAGE = "pending:";
/** A draft whose images never came. */
export const withoutPendingImages = (markdown: string) =>
    markdown.replace(/!\[(?:\\.|[^\]\\])*\]\(pending:[^()\s]*\)\n*/g, "").trim();

export const readImageWidth = (title: string | null | undefined) => {
    const width = /^width (\d{1,5})$/.exec(title ?? "")?.[1];
    return width ? Number(width) : null;
};
export const writeImageWidth = (width: number) => `width ${Math.round(width)}`;
