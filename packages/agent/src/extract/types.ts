/** A part of a file in order: text as it was found, or a picture the model has to read. */
export type Piece = {
    /** The page it is, when the file has pages. */
    page: number | null;
    text: string;
    /** A JPEG of the page. With `text`, its words are known and only their layout isn't. */
    image: Uint8Array | null;
};

/** What wasn't taken from the file. */
export type LeftOut = { what: "pages" | "pictures" | "sheets" | "rows" | "text"; count: number };

export type Extracted = { pieces: Piece[]; leftOut: LeftOut[] };

/** The file can't be read, for a reason worth telling. */
export class UnreadableFileError extends Error {
    name = "UnreadableFileError";
}

export const PAGES_MAX = 150;
/** Pages the model reads from a picture. */
export const PICTURES_MAX = 30;
export const TEXT_MAX = 400_000;
/** Once unpacked: a small archive can hold gigabytes. */
export const UNPACKED_MAX = 80_000_000;
