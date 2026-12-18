import { IMAGE_MAX_BYTES, IMAGE_TYPES, type ImageExtension } from "@ouvrage/shared";

/** The longest side of an image, in pixels: twice what a page shows, for sharp print. */
const SIDE_MAX = 2400;
/** A drawing this heavy is a photo saved as one. */
const PNG_MAX = 3 * 1024 * 1024;
const QUALITY = 0.88;

const encode = (canvas: HTMLCanvasElement, extension: ImageExtension) =>
    new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error("no image"))),
            IMAGE_TYPES[extension],
            QUALITY,
        ),
    );

/** Whether anything shows through it, going by a small copy. */
function isSeeThrough(image: ImageBitmap) {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [64, 64];
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(image, 0, 0, 64, 64);
    const { data } = context.getImageData(0, 0, 64, 64);
    for (let at = 3; at < data.length; at += 4) if (data[at]! < 250) return true;
    return false;
}

/**
 * An image as Word, PDF and every browser can show it: a PNG or a JPEG of a reasonable size. Photos are drawn again,
 * the right way up, which also leaves out where they were taken. Fails for what the browser can't read.
 */
export async function prepareImage(file: File): Promise<{ file: File; extension: ImageExtension }> {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, SIDE_MAX / Math.max(image.width, image.height));
    if (file.type === "image/png" && scale === 1 && file.size <= PNG_MAX) {
        image.close();
        return { file, extension: "png" };
    }
    const extension = file.type === "image/jpeg" || !isSeeThrough(image) ? "jpg" : "png";
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const blob = await encode(canvas, extension);
    if (blob.size > IMAGE_MAX_BYTES) throw new Error("too large");
    return { file: new File([blob], `image.${extension}`, { type: blob.type }), extension };
}
