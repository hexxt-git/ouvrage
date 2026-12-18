import type { TRPCClient } from "@trpc/client";
import type { AppRouter } from "@ouvrage/api";

export type Uploaded = { key: string; name: string; size: number; mime: string };

/** Browsers don't know every type they let people pick. */
const MIMES: Record<string, string> = {
    md: "text/markdown",
    txt: "text/plain",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

const mimeOf = ({ name, type }: File) =>
    type || MIMES[name.split(".").at(-1)!.toLowerCase()] || "application/octet-stream";

/** `fetch` doesn't say how much of a file has left. */
export const put = (url: string, file: File, mime: string, onProgress: (bytes: number) => void) =>
    new Promise<void>((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.upload.onprogress = ({ loaded }) => onProgress(loaded);
        request.onload = () =>
            request.status >= 200 && request.status < 300
                ? resolve()
                : reject(new Error(`The file could not be stored (${request.status}).`));
        request.onerror = () => reject(new Error("The file could not be stored."));
        request.open("PUT", url);
        request.setRequestHeader("Content-Type", mime);
        request.send(file);
    });

/** Stores a file, and says where. The server only learns of it when the key is sent along with something. */
export async function upload(
    client: TRPCClient<AppRouter>,
    file: File,
    onProgress: (bytes: number) => void = () => {},
): Promise<Uploaded> {
    const { name, size } = file;
    const mime = mimeOf(file);
    const { key, url } = await client.files.createUpload.mutate({ name, contentType: mime, size });
    await put(url, file, mime, onProgress);
    return { key, name, size, mime };
}
