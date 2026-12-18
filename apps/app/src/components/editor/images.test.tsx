import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { beforeEach, expect, test, vi } from "vitest";
import { put } from "@/libs/upload";
import { withApp } from "@/test/stories";
import { editorExtensions } from "./extensions";
import { ImageMenu } from "./image-menu";
import { addImages, useImageUploads } from "./image-uploads";

const ADDRESS = "/api/images/5f0c9a52-7a41-4c6e-8a55-0d1b7b1c9e10/9b2f64d0-3c1e-4a77-9d7e-000000000001.png";
const OTHER = ADDRESS.replace("1.png", "2.png");

vi.mock("@/libs/upload", () => ({ put: vi.fn() }));
// jsdom can't read images.
vi.mock("./prepare-image", () => ({ prepareImage: async (file: File) => ({ file, extension: "png" }) }));

let editor: Editor;
function Page({ content }: { content: string }) {
    const made = useEditor({ extensions: editorExtensions, content, contentType: "markdown" });
    editor = made;
    useImageUploads();
    return (
        <>
            <EditorContent editor={made} />
            <ImageMenu editor={made} scroller={{ current: document.body }} onAsk={() => {}} />
        </>
    );
}
async function show(content: string) {
    const answers = [ADDRESS, OTHER];
    render(
        withApp("/", {
            "documents.addImage": () => ({ address: answers.shift(), url: "https://example.com/put" }),
        })(() => <Page content={content} />, {} as never),
    );
    await screen.findByText(/Text/);
}
const file = (name = "plan.png", type = "image/png") => new File(["image"], name, { type });

beforeEach(() => {
    URL.createObjectURL = () => "blob:preview";
    vi.mocked(put).mockReset().mockResolvedValue();
});

test("an image goes under the line it was put on, with its lasting address", async () => {
    await show("Text\n\nMore\n");
    editor.commands.setTextSelection(3);
    addImages(editor, [file(), file("notes.txt", "text/plain")]);
    expect(editor.getMarkdown()).toBe("Text\n\nMore\n");
    await waitFor(() => expect(editor.getMarkdown()).toBe(`Text\n\n![](${ADDRESS})\n\nMore\n`));
    editor.commands.undo();
    expect(editor.getMarkdown()).toBe("Text\n\nMore\n");
    editor.commands.redo();
    await waitFor(() => expect(editor.getMarkdown()).toContain(ADDRESS));
});

test("an image that didn't go through says so, stays out of the text, and can be sent again", async () => {
    vi.mocked(put).mockRejectedValueOnce(new Error("offline"));
    await show("Text\n");
    addImages(editor, [file()]);
    expect((await screen.findByRole("alert")).textContent).toContain("The image wasn't sent.");
    expect(editor.getMarkdown()).toBe("Text\n");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(editor.getMarkdown()).toContain(`![](${OTHER})`));
    expect(screen.queryByRole("alert")).toBeNull();
});

test("an image of another site is never loaded, only named", async () => {
    await show("Text ![Plan](https://example.com/plan.png)\n");
    expect(screen.getByText("Image from another site, not loaded")).toBeTruthy();
    expect(document.querySelector(".image img")).toBeNull();
    expect(editor.getMarkdown()).toBe("Text ![Plan](https://example.com/plan.png)\n");
});

test("a selected image gets a caption and a width", async () => {
    await show(`Text\n\n![](${ADDRESS})\n`);
    editor.commands.focus();
    editor.commands.setNodeSelection(7);
    await userEvent.click(await screen.findByRole("button", { name: "Add a caption" }));
    await userEvent.type(await screen.findByRole("textbox", { name: "Caption" }), "The plan{Enter}");
    await userEvent.click(await screen.findByRole("button", { name: "50% of the text's width" }));
    expect(editor.getMarkdown()).toBe(`Text\n\n![The plan](${ADDRESS} "width 316")\n`);
});
