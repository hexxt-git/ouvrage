import { docx } from "./docx.js";
import { picture } from "./image.js";
import { pdf } from "./pdf.js";
import { decode } from "./plain-text.js";
import { UnreadableFileError, type Extracted } from "./types.js";
import { unpack } from "./xml.js";
import { xlsx } from "./xlsx.js";

const ascii = (bytes: Uint8Array, from: number, to: number) =>
    String.fromCharCode(...bytes.subarray(from, to));

/** What a file says, by what is in it rather than by its name. */
export async function extract(name: string, bytes: Uint8Array): Promise<Extracted> {
    if (!bytes.length) throw new UnreadableFileError("the file is empty");
    if (ascii(bytes, 0, 1024).includes("%PDF-")) return pdf(bytes);
    if (ascii(bytes, 0, 2) === "PK") {
        const parts = Object.keys(
            unpack(bytes, (part) => part === "word/document.xml" || part === "xl/workbook.xml"),
        );
        if (parts.includes("word/document.xml")) return docx(bytes);
        if (parts.includes("xl/workbook.xml")) return xlsx(bytes);
        throw new UnreadableFileError("this kind of file can't be read");
    }
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf)
        throw new UnreadableFileError("this is an old or locked Office file: save it as .docx or .xlsx");
    if (ascii(bytes, 4, 8) === "ftyp" && /^(?:hei|hev|mif1|msf1)/.test(ascii(bytes, 8, 12)))
        throw new UnreadableFileError("HEIC pictures can't be read: save it as JPEG");
    const isPicture =
        (bytes[0] === 0x89 && ascii(bytes, 1, 4) === "PNG") ||
        (bytes[0] === 0xff && bytes[1] === 0xd8) ||
        (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP");
    if (isPicture) return { pieces: [{ page: null, text: "", image: await picture(bytes) }], leftOut: [] };
    if (!/\.(?:md|markdown|txt|csv)$/i.test(name))
        throw new UnreadableFileError("this kind of file can't be read");
    return { pieces: [{ page: null, text: decode(bytes).trim(), image: null }], leftOut: [] };
}
