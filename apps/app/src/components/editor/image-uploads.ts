import { useEffect } from "react";
import { Fragment, Slice, type Node } from "@tiptap/pm/model";
import { NodeSelection, Plugin, type EditorState } from "@tiptap/pm/state";
import { Extension, type Editor } from "@tiptap/react";
import { create } from "zustand";
import { readImageAddress } from "@ouvrage/shared";
import { toast } from "@ouvrage/ui/toast";
import { PENDING } from "@/components/common/rich-text/image";
import { i18n } from "@/i18n";
import { put } from "@/libs/upload";
import { useTRPCClient } from "@/trpc";
import { prepareImage } from "./prepare-image";

type Client = ReturnType<typeof useTRPCClient>;

/** An image on its way to the server. The text holds its id until the image has an address. */
type Upload = {
    file: File | null;
    /** What the image looks like meanwhile. */
    preview: string | null;
    /** From 0 to 1. */
    progress: number;
    state: "sending" | "failed" | "unreadable" | "done";
    /** Once stored; or where it was copied from, when it could not be fetched. */
    address: string | null;
};

export const useUploads = create<Record<string, Upload>>()(() => ({}));
const patch = (id: string, change: Partial<Upload>) =>
    useUploads.setState((uploads) => (uploads[id] ? { [id]: { ...uploads[id], ...change } } : {}));

let client: Client | null = null;

async function send(id: string) {
    const file = useUploads.getState()[id]?.file;
    if (!file || !client) return patch(id, { state: "failed" });
    patch(id, { state: "sending", progress: 0 });
    const image = await prepareImage(file).catch(() => null);
    if (!image) return patch(id, { state: "unreadable" });
    try {
        const { address, url } = await client.documents.addImage.mutate({
            extension: image.extension,
            size: image.file.size,
        });
        await put(url, image.file, image.file.type, (bytes) =>
            patch(id, { progress: bytes / image.file.size }),
        );
        patch(id, { state: "done", address, progress: 1 });
    } catch {
        patch(id, { state: "failed" });
    }
}

const begin = (upload: Partial<Upload>) => {
    const id = `${PENDING}${crypto.randomUUID()}`;
    useUploads.setState({
        [id]: { file: null, preview: null, progress: 0, state: "sending", address: null, ...upload },
    });
    return id;
};

function beginFile(file: File) {
    const id = begin({ file, preview: URL.createObjectURL(file) });
    void send(id);
    return id;
}

/** An image of a page that was copied: kept with us when its site lets us have it, else left as an address. */
function beginAddress(address: string) {
    const id = begin({});
    void fetch(address, { credentials: "omit", referrerPolicy: "no-referrer" })
        .then((response) => (response.ok ? response.blob() : Promise.reject(new Error("refused"))))
        .then((blob) => {
            const file = new File([blob], "image", { type: blob.type });
            patch(id, { file, preview: URL.createObjectURL(file) });
            return send(id);
        })
        .catch(() =>
            patch(id, /^https?:/i.test(address) ? { state: "done", address } : { state: "unreadable" }),
        );
    return id;
}

export const retryUpload = (id: string) => void send(id);

const isImage = ({ type, name }: File) =>
    type.startsWith("image/") || /\.(?:png|jpe?g|webp|gif|avif|bmp|heic)$/i.test(name);

/** Where images go: an empty line, or a line of their own under the block they were put on. */
function placeFor({ doc }: EditorState, position: number): { from: number; to: number; inline: boolean } {
    const $position = doc.resolve(position);
    const { parent } = $position;
    if (!parent.isTextblock) return { from: position, to: position, inline: false };
    if (parent.type.name === "paragraph" && !parent.content.size)
        return { from: position, to: position, inline: true };
    const after = $position.after();
    return { from: after, to: after, inline: false };
}

/** Puts images in the text, at the caret or at a position, and sends them. */
export function addImages(editor: Editor, files: File[], position = editor.state.selection.from) {
    const images = files.filter(isImage);
    if (images.length < files.length) toast.error(i18n.t("editor.image.onlyImages"));
    if (!images.length) return;
    const { schema, tr } = editor.state;
    const { image, paragraph } = schema.nodes;
    const nodes = images.map((file) => image!.create({ src: beginFile(file) }));
    const { from, to, inline } = placeFor(editor.state, position);
    const [first, ...rest] = nodes;
    if (inline) {
        tr.insert(from, first!);
        const after = tr.doc.resolve(from).after();
        tr.insert(
            after,
            rest.map((node) => paragraph!.create(null, node)),
        );
    } else
        tr.replaceWith(
            from,
            to,
            nodes.map((node) => paragraph!.create(null, node)),
        );
    editor.view.dispatch(tr.scrollIntoView());
}

/** Puts another image in the place of the one at a position. */
export function replaceImage(editor: Editor, position: number, file: File) {
    const { tr } = editor.state;
    tr.setNodeAttribute(position, "src", beginFile(file));
    tr.setSelection(NodeSelection.create(tr.doc, position));
    editor.view.dispatch(tr);
}

/** Copied images come in as ones to send: what a page or a file holds isn't ours yet. */
function adopt(slice: Slice): Slice {
    let found = false;
    const walk = (fragment: Fragment): Fragment => {
        const nodes: Node[] = [];
        fragment.forEach((node) => {
            const src = node.type.name === "image" ? String(node.attrs.src) : "";
            if (/^(?:data:image\/|https?:)/i.test(src) && !readImageAddress(src)) {
                found = true;
                nodes.push(node.type.create({ ...node.attrs, src: beginAddress(src), width: null }));
            } else nodes.push(node.copy(walk(node.content)));
        });
        return Fragment.from(nodes);
    };
    const content = walk(slice.content);
    return found ? new Slice(content, slice.openStart, slice.openEnd) : slice;
}

/** The files of a paste. Programs that copy a table or a page add a picture of it, which nobody wants. */
function pastedImages(data: DataTransfer): File[] {
    const files = [...data.files].filter(isImage);
    const html = data.getData("text/html");
    if (!files.length || !html) return files;
    const { body } = new DOMParser().parseFromString(html, "text/html");
    return body.querySelectorAll("img").length === 1 && !body.textContent?.trim() ? files : [];
}

export const ImageUploads = Extension.create({
    name: "imageUploads",
    priority: 700,
    addProseMirrorPlugins() {
        const { editor } = this;
        return [
            new Plugin({
                props: {
                    handlePaste(_view, { clipboardData }) {
                        const files = clipboardData ? pastedImages(clipboardData) : [];
                        if (files.length) addImages(editor, files);
                        return files.length > 0;
                    },
                    handleDrop(view, event) {
                        const files = [...(event.dataTransfer?.files ?? [])];
                        if (!files.length || !editor.isEditable) return false;
                        const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
                        addImages(editor, files, at?.pos ?? view.state.doc.content.size);
                        event.preventDefault();
                        return true;
                    },
                    transformPasted: adopt,
                },
                view: () => {
                    /** Gives the images that have arrived their address, in the text and after an undo too. */
                    const settle = () => {
                        const uploads = useUploads.getState();
                        const { tr, doc } = editor.state;
                        doc.descendants((node, position) => {
                            if (node.type.name !== "image" || !String(node.attrs.src).startsWith(PENDING))
                                return;
                            const address = uploads[node.attrs.src as string]?.address;
                            if (address) tr.setNodeAttribute(position, "src", address);
                        });
                        if (tr.docChanged) editor.view.dispatch(tr.setMeta("addToHistory", false));
                    };
                    const arrived = () =>
                        Object.values(useUploads.getState()).filter(({ address }) => address).length;
                    let count = arrived();
                    const stop = useUploads.subscribe(() => {
                        if (count === arrived()) return;
                        count = arrived();
                        if (!editor.isDestroyed) settle();
                    });
                    return {
                        update(view, before) {
                            if (count && view.state.doc !== before.doc)
                                queueMicrotask(() => !editor.isDestroyed && settle());
                        },
                        destroy: stop,
                    };
                },
            }),
        ];
    },
});

/** Lets this page send images, and asks before it closes while some are on their way. */
export function useImageUploads() {
    const trpc = useTRPCClient();
    useEffect(() => {
        client = trpc;
        const onLeave = (event: BeforeUnloadEvent) => {
            if (Object.values(useUploads.getState()).some(({ state }) => state === "sending"))
                event.preventDefault();
        };
        addEventListener("beforeunload", onLeave);
        return () => removeEventListener("beforeunload", onLeave);
    }, [trpc]);
}
