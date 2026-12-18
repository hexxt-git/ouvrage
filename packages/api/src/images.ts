import { randomUUID } from "node:crypto";
import {
    IMAGE_MAX_BYTES,
    IMAGE_TYPES,
    imageAddress,
    readImageAddress,
    type ImageExtension,
    type StoredImage,
} from "@ouvrage/shared";
import type { ImageShelf } from "@ouvrage/agent";
import { logger } from "./logger.js";
import type { Storage } from "./providers/storage.js";
import { membership } from "./store/organizations.js";
import type { Context } from "./trpc.js";

/** The images of documents belong to the workspace, not to whoever put them there. */
const keyOf = ({ organizationId, id, extension }: StoredImage) =>
    `images/${organizationId}/${id}.${extension}`;

const UPLOAD_SECONDS = 10 * 60;
const LINK_SECONDS = 5 * 60;
/** Browsers may keep the answer this long: less than the link it leads to lasts. */
export const IMAGE_CACHE_SECONDS = LINK_SECONDS - 60;

/** A link to upload an image to, and the address it has for good. */
export async function newImage(storage: Storage, organizationId: string, extension: ImageExtension) {
    const image = { organizationId, id: randomUUID(), extension };
    return {
        address: imageAddress(image),
        url: await storage.uploadUrl(keyOf(image), IMAGE_TYPES[extension], UPLOAD_SECONDS),
    };
}

/**
 * Where the image at an address can be fetched for the next minutes. Null when there is none, and just the same for
 * whoever isn't a member of its workspace.
 */
export async function findImage(
    { db, storage, session }: Pick<Context, "db" | "storage" | "session">,
    address: string,
): Promise<string | null> {
    const image = readImageAddress(address);
    if (!image || !session || !(await membership(db, session.user.id, image.organizationId))) return null;
    const size = await storage.size(keyOf(image));
    if (size === null || size > IMAGE_MAX_BYTES) return null;
    return storage.downloadUrl(keyOf(image), LINK_SECONDS, {
        name: `${image.id}.${image.extension}`,
        // Never what the uploader said it was: a page could be stored under an image's name.
        mime: IMAGE_TYPES[image.extension],
    });
}

/** The images of a workspace, for the agent. */
export const imageShelf = (storage: Storage, organizationId: string): ImageShelf => ({
    async keep(bytes, extension) {
        const image = { organizationId, id: randomUUID(), extension };
        await storage.put(keyOf(image), bytes, IMAGE_TYPES[extension]);
        return imageAddress(image);
    },
    async open(address) {
        const image = readImageAddress(address);
        if (image?.organizationId !== organizationId) return null;
        const size = await storage.size(keyOf(image));
        if (size === null || size > IMAGE_MAX_BYTES) return null;
        return { bytes: await storage.get(keyOf(image)), mime: IMAGE_TYPES[image.extension] };
    },
});

const ADDRESSES = /\/api\/images\/[\w-]+\/[0-9a-f-]{36}\.(?:png|jpg)/g;
/** A file holds this many images and this many bytes of them; the others are only named in it. */
const EXPORT_IMAGES = 80;
const EXPORT_BYTES = 40 * 1024 * 1024;

/** The images of a text, by address, for the file made of it. Those of another workspace are left out. */
export async function imagesIn(storage: Storage, organizationId: string, markdown: string) {
    const found = new Map<string, Uint8Array>();
    let bytes = 0;
    for (const address of [...new Set(markdown.match(ADDRESSES))].slice(0, EXPORT_IMAGES)) {
        const image = readImageAddress(address);
        if (image?.organizationId !== organizationId) continue;
        try {
            const size = await storage.size(keyOf(image));
            if (size === null || size > IMAGE_MAX_BYTES || bytes + size > EXPORT_BYTES) continue;
            bytes += size;
            found.set(address, await storage.get(keyOf(image)));
        } catch (error) {
            logger.warn("export: an image could not be fetched", { error });
        }
    }
    return found;
}
