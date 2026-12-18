import { createCanvas, loadImage } from "@napi-rs/canvas";
import { UnreadableFileError } from "./types.js";

/** Beyond this the model shrinks a picture by itself, and small print is lost either way. */
const SIDE_MAX = 2000;
const PIXELS_MAX = 80_000_000;
const QUALITY = 82;

/** Width and height as a PNG or a JPEG says, without decoding it. */
function sizeOf(bytes: Uint8Array): [number, number] | null {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.byteLength < 30) return null;
    if (view.getUint32(0) === 0x89504e47) return [view.getUint32(16), view.getUint32(20)];
    if (view.getUint16(0) !== 0xffd8) return null;
    for (let at = 2; at + 9 < view.byteLength;) {
        const marker = view.getUint16(at);
        if (marker >= 0xffc0 && marker <= 0xffcf && ![0xffc4, 0xffc8, 0xffcc].includes(marker))
            return [view.getUint16(at + 7), view.getUint16(at + 5)];
        at += 2 + view.getUint16(at + 2);
    }
    return null;
}

/** A picture as a JPEG the model takes: upright, on white, no larger than it can see. */
export async function picture(bytes: Uint8Array): Promise<Uint8Array> {
    const [wide = 0, high = 0] = sizeOf(bytes) ?? [];
    if (wide * high > PIXELS_MAX) throw new UnreadableFileError("the picture is too large");
    const image = await loadImage(bytes).catch(() => {
        throw new UnreadableFileError("the picture is damaged");
    });
    const { width, height } = image;
    if (!width || !height || width * height > PIXELS_MAX)
        throw new UnreadableFileError("the picture is too large");
    const scale = Math.min(1, SIDE_MAX / Math.max(width, height));
    const canvas = createCanvas(
        Math.max(1, Math.round(width * scale)),
        Math.max(1, Math.round(height * scale)),
    );
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.encode("jpeg", QUALITY);
}
