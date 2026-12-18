import { TEXT_WIDTH } from "@ouvrage/shared";

/** An image a file can hold, with its size in pixels. */
export type Picture = { bytes: Uint8Array; type: "png" | "jpg"; width: number; height: number };

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const SIDE_MAX = 20_000;

function jpegSize(view: DataView): [number, number] | null {
    for (let at = 2; at + 9 < view.byteLength;) {
        if (view.getUint8(at) !== 0xff) return null;
        const marker = view.getUint8(at + 1);
        if (marker === 0xff) {
            at++;
            continue;
        }
        const frame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
        if (frame) return [view.getUint16(at + 7), view.getUint16(at + 5)];
        at += 2 + view.getUint16(at + 2);
    }
    return null;
}

/** Goes by what is in the bytes, whatever the file was called; null for anything but a PNG or a JPEG. */
export function readPicture(bytes: Uint8Array): Picture | null {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const png = bytes.length > 24 && PNG.every((byte, at) => bytes[at] === byte);
    const jpg = !png && bytes.length > 12 && bytes[0] === 0xff && bytes[1] === 0xd8;
    const size = png ? [view.getUint32(16), view.getUint32(20)] : jpg ? jpegSize(view) : null;
    const [width, height] = size ?? [];
    if (!width || !height || width > SIDE_MAX || height > SIDE_MAX) return null;
    return { bytes, type: png ? "png" : "jpg", width, height };
}

/**
 * How large an image is drawn, in points, in a column of text \`room\` points wide: as large as in the editor, where the
 * text is \`TEXT_WIDTH\` pixels wide and \`full\` points on paper.
 */
export function fitPicture(
    picture: Picture,
    asked: number | null,
    { full, room, tallest }: { full: number; room: number; tallest: number },
) {
    const wanted = Math.min(((asked ?? picture.width) * full) / TEXT_WIDTH, room);
    const width = Math.min(wanted, (tallest * picture.width) / picture.height);
    return { width, height: (width * picture.height) / picture.width };
}
