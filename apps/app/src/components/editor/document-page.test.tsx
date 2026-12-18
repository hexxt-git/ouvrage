import { useState } from "react";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TRPCClientError } from "@trpc/client";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AppToaster } from "@/components/shell/app-toaster";
import { documentHandlers, withAnswer } from "@/test/documents";
import { withApp } from "@/test/stories";
import { DocumentPage } from "./document-page";
import { type DocumentView } from "./document-view";

const agent = createAgent();

beforeEach(() => {
    localStorage.clear();
    // Wide enough for the panel beside the document.
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.startsWith("(min-width") }));
});
afterEach(() => vi.unstubAllGlobals());

function Page() {
    const [view, setView] = useState<DocumentView>({});
    return <DocumentPage id="kora-oran" view={view} onViewChange={setView} />;
}

const show = (handlers = documentHandlers({ pace: 1 })) =>
    render(
        <>
            <AppToaster />
            {withApp("/projects/kora/documents/kora-oran", handlers)(
                () => (
                    <Page />
                ),
                {} as never,
            )}
        </>,
    );

const text = async () => (await screen.findByRole("textbox", { name: /Oran hospital/ })).textContent;

test("everything has a name", async () => {
    show();
    await text();
    // The entry called "closed" lists what isn't open; it isn't a control.
    const entries = agent.snapshot().filter(({ component }) => component !== "closed");
    expect(entries.length).toBeGreaterThan(5);
    for (const entry of entries)
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
});

test("sections fold from the outline, and a search opens the one it finds something in", async () => {
    show();
    await text();
    const outline = within(screen.getByRole("navigation", { name: "Sections" }));
    await userEvent.click(outline.getByRole("button", { name: "Fold 4. Technical requirements" }));
    expect(outline.queryByRole("button", { name: "4.2 Energy" })).toBeNull();
    expect(outline.getByRole("button", { name: "Open 4. Technical requirements" })).toBeTruthy();

    await userEvent.keyboard("{Control>}f{/Control}");
    await userEvent.type(await screen.findByRole("textbox", { name: "Find" }), "generators");
    expect(await outline.findByRole("button", { name: /^4\.2 Energy/ })).toBeTruthy();
    for (const entry of agent.snapshot().filter(({ component }) => component !== "closed"))
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("search")).toBeNull();
});

test("the outline names what is in each section, and folding one puts it away", async () => {
    show(
        documentHandlers({
            change: (document) => ({
                ...document,
                markdown:
                    "## Part\n\nSome words\n\n![The front](/api/images/a/b.png)\n\n- First item\n- Second\n\n| Lot | Count |\n| --- | --- |\n| A | 1 |",
            }),
        }),
    );
    await text();
    const outline = within(screen.getByRole("navigation", { name: "Sections" }));
    for (const name of ["Some words", "The front", "First item", "Lot · Count"])
        expect(outline.getByRole("button", { name })).toBeTruthy();
    await userEvent.click(outline.getByRole("button", { name: "Fold Part" }));
    expect(outline.queryByRole("button", { name: "The front" })).toBeNull();
});

test("the keyboard opens what can be done with a line", async () => {
    show();
    await text();
    const line = screen.getByRole("textbox", { name: /Oran hospital/ });
    line.focus();
    await userEvent.keyboard("{Control>}/{/Control}");
    const menu = within(await screen.findByRole("menu"));
    for (const name of ["Ask for a change", "Turn into", "Move down", "Duplicate", "Delete"])
        expect(menu.getByRole("menuitem", { name: new RegExp(`^${name}`) })).toBeTruthy();
});

test("an issue is opened, fixed, and the next one opens", async () => {
    show();
    await text();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await userEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect(await text()).toContain("start within 10 seconds");
    expect(await screen.findByText(/30 months from 1 March 2027/)).toBeTruthy();
});

test("an agent asks for a change, and what it proposes waits in the text", async () => {
    show();
    await text();
    const asked = await agent.act({
        steps: [
            {
                ref: "Ask for a change or a question",
                action: "setValue",
                args: ["Give every deadline a date"],
            },
        ],
    });
    expect(asked.ok, asked.error?.message).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    const bar = await screen.findByRole("group", { name: "3 proposed changes" });
    expect(await text()).toContain("start quickly");

    await userEvent.click(within(bar).getByRole("button", { name: "Accept all" }));
    await waitFor(() => expect(screen.queryByRole("group", { name: "3 proposed changes" })).toBeNull());
    expect(await text()).not.toContain("start quickly");
});

const OLD = "/api/images/org/00000000-0000-4000-8000-000000000001.png";
const NEW = "/api/images/org/00000000-0000-4000-8000-000000000002.jpg";
const drawn = (edits: object[]) => ({
    ...documentHandlers({
        pace: 1,
        change: (document) => ({
            ...document,
            markdown: `${document.markdown}\n\n![The plan](${OLD} "width 320")`,
        }),
    }),
    "documents.ask": async function* () {
        yield { type: "drawing" } as const;
        await new Promise((resolve) => setTimeout(resolve, 80));
        yield {
            type: "done",
            message: {
                id: "answer",
                from: "assistant",
                text: "Here it is.",
                quote: null,
                edits: edits.map((edit, index) => ({
                    id: `edit-${index}`,
                    before: "",
                    issueId: null,
                    state: "pending",
                    ...edit,
                })),
            },
        } as never;
    },
});

test("an image is drawn, proposed, and takes the place and the size of another", async () => {
    const handlers = drawn([
        { section: "1. Purpose", after: `![The front](${NEW})` },
        { section: "1. Purpose", after: `![The plan at dusk](${NEW})`, image: OLD },
    ]);
    const save = vi.fn(handlers["documents.save"]);
    show({ ...handlers, "documents.save": save } as never);
    await text();
    await userEvent.click(screen.getByRole("tab", { name: "Assistant" }));
    const request = { ref: "Ask for a change or a question", action: "setValue", args: ["Draw the front"] };
    await agent.act({ steps: [request] });
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Drawing the image…")).toBeTruthy();
    const bar = await screen.findByRole("group", { name: /proposed changes/ });
    expect(screen.getByRole("img", { name: "The plan at dusk" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "The plan" })).toBeTruthy();

    await userEvent.click(within(bar).getByRole("button", { name: "Accept all" }));
    await waitFor(() => expect(save).toHaveBeenCalled(), { timeout: 3000 });
    const { markdown } = save.mock.calls.at(-1)![0] as { markdown: string };
    expect(markdown).toContain(`![The plan at dusk](${NEW} "width 320")`);
    expect(markdown).not.toContain(OLD);
    expect(markdown).toContain(`![The front](${NEW})`);
});

test("rejected changes leave the text as it was", async () => {
    show(documentHandlers({ change: withAnswer("Give every deadline a date") }));
    await text();
    await userEvent.click(await screen.findByRole("button", { name: "Reject all" }));
    expect(await text()).toContain("Backup generators start quickly");
    expect(screen.queryByRole("button", { name: "Reject all" })).toBeNull();
});

test("the document is made into a file, one at a time, and a failure says so", async () => {
    const asked: unknown[] = [];
    let finish = (_file: { name: string; url: string }) => {};
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    show({
        ...documentHandlers({ pace: 1 }),
        "documents.export": ((input: unknown) => {
            asked.push(input);
            if (asked.length > 1) throw new Error("down");
            return new Promise((resolve) => (finish = resolve));
        }) as never,
    });
    await text();
    await userEvent.click(screen.getByRole("button", { name: "Export" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Word" }));
    const busy = await screen.findByRole("button", { name: "Preparing…" });
    expect(busy.hasAttribute("disabled") || busy.getAttribute("aria-disabled") === "true").toBe(true);
    expect(asked).toEqual([{ id: "kora-oran", locale: "en", format: "docx" }]);
    finish({ name: "Oran.docx", url: "https://example.com/file" });
    await userEvent.click(await screen.findByRole("button", { name: "Export" }));
    expect(clicked).toHaveBeenCalledOnce();
    await userEvent.click(await screen.findByRole("menuitem", { name: "PDF" }));
    expect(await screen.findByText(/The file could not be made/)).toBeTruthy();
    clicked.mockRestore();
});

test("it says how far the review is, and an edit puts it behind", async () => {
    show(documentHandlers({ pace: 1, change: (document) => ({ ...document, review: "done" }) }));
    await text();
    await userEvent.click(screen.getByRole("tab", { name: /Issues/ }));
    expect(await screen.findByText("The text was checked after the last edit.")).toBeTruthy();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await userEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect(
        await screen.findByText("The latest edits haven't been checked yet.", undefined, { timeout: 3000 }),
    ).toBeTruthy();
});

test("a check can be asked for, of what is on the screen", async () => {
    const handlers = documentHandlers({
        pace: 1,
        change: (document) => ({ ...document, review: "done" }),
    });
    const calls: string[] = [];
    show({
        ...handlers,
        "documents.save": (input: unknown) => {
            calls.push("save");
            return handlers["documents.save"](input);
        },
        "documents.check": (input: unknown) => {
            calls.push("check");
            handlers["documents.check"](input);
        },
    });
    await text();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await userEvent.click(await screen.findByRole("button", { name: "Accept" }));
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Check now" });
    await userEvent.click(button);
    expect(await screen.findByText("Checking the text…")).toBeTruthy();
    await waitFor(() => expect(calls).toEqual(["save", "check"]));
    expect(button.disabled).toBe(true);
});

test("an assistant that is off says so, without offering to ask again", async () => {
    show({
        ...documentHandlers({ pace: 1 }),
        "documents.ask": (() => {
            throw TRPCClientError.from({
                error: { code: -32012, message: "off", data: { code: "PRECONDITION_FAILED" } },
            } as never);
        }) as never,
    });
    await text();
    await userEvent.click(screen.getByRole("tab", { name: "Assistant" }));
    await userEvent.click(await screen.findByRole("button", { name: "Write the penalties in full" }));
    expect(await screen.findByText("The assistant isn't available at the moment.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ask again" })).toBeNull();
});

test("an older version shows what it changed, and can be restored", async () => {
    show();
    await text();
    await userEvent.click(screen.getByRole("button", { name: "Version history" }));
    await userEvent.click(await screen.findByRole("button", { name: /changes, Yanis Tahar$/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Restore this version" }));
    expect(await text()).toContain("28,500 m²");
});

test("what a colleague wrote meanwhile is merged with what is written here", async () => {
    const handlers = documentHandlers({ pace: 1 });
    const { markdown } = handlers["documents.get"]({ id: "kora-oran" })!;
    const theirs = markdown.replace("within 30 months", "within 28 months");
    const sent: { markdown: string; revision: number }[] = [];
    show({
        ...handlers,
        "documents.save": (input: unknown) => {
            const save = input as { markdown: string; revision: number };
            sent.push(save);
            const updatedAt = new Date();
            return save.revision === 1
                ? { saved: false, markdown: theirs, revision: 2, updatedAt }
                : { saved: true, markdown: save.markdown, revision: 3, updatedAt };
        },
    });
    await text();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await userEvent.click(await screen.findByRole("button", { name: "Accept" }));
    await waitFor(() => expect(sent).toHaveLength(2), { timeout: 3000 });
    for (const written of [await text(), sent[1]!.markdown]) {
        expect(written).toContain("start within 10 seconds");
        expect(written).toContain("within 28 months");
    }
});

test("without a connection the changes stay on the device, and are saved when the document is next opened", async () => {
    const down = () => {
        throw new Error("offline");
    };
    show({ ...documentHandlers({ pace: 1 }), "documents.save": down });
    await text();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await userEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect(await screen.findByText("Offline, kept here")).toBeTruthy();
    cleanup();

    const handlers = documentHandlers({ pace: 1 });
    const save = vi.fn(handlers["documents.save"]);
    show({ ...handlers, "documents.save": save });
    await waitFor(async () => expect(await text()).toContain("start within 10 seconds"));
    await waitFor(() => expect(save).toHaveBeenCalled());
    await waitFor(() =>
        expect(Object.keys(localStorage).filter((key) => key.startsWith("unsent:"))).toEqual([]),
    );
});

test("sending for review with open issues asks first, and approving locks the text", async () => {
    show();
    await text();
    await userEvent.click(screen.getByRole("button", { name: "Send for review" }));
    await userEvent.click(await screen.findByRole("button", { name: "Send anyway" }));
    await userEvent.click(await screen.findByRole("button", { name: "Approve" }));
    await userEvent.click(await screen.findByRole("button", { name: "Approve anyway" }));
    await screen.findByRole("button", { name: "Reopen for editing" });
    const written = screen.getByLabelText(/Oran hospital construction/, { selector: ".document" });
    expect(written.getAttribute("contenteditable")).toBe("false");
    await userEvent.click(screen.getByRole("tab", { name: "Assistant" }));
    expect(await screen.findByRole("textbox", { name: "Ask a question" })).toBeTruthy();
});
