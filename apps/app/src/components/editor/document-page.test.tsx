import { useState } from "react";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TRPCClientError } from "@trpc/client";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sampleDocument } from "@ouvrage/shared/sample-document";
import { AppToaster } from "@/components/shell/app-toaster";
import { documentHandlers, sampleQuestions, withAnswer, withOffers } from "@/test/documents";
import { requestKey, unsent } from "@/libs/unsent";
import { withApp } from "@/test/stories";
import { DocumentPage } from "./document-page";
import { type DocumentView } from "./document-view";

vi.mock("@/libs/upload", () => ({
    upload: async (_client: unknown, { name, size }: File) => ({
        key: `users/u/${name}`,
        name,
        size,
        mime: "text/plain",
    }),
}));

const agent = createAgent();

beforeEach(() => {
    localStorage.clear();
    // Wide enough for the chat beside the document.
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

async function ask(request: string) {
    const steps = [{ ref: "Ask for a change or a question", action: "setValue", args: [request] }];
    const asked = await agent.act({ steps });
    expect(asked.ok, asked.error?.message).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
}

/** Has the assistant fix the first issue, and accepts what it proposes. */
async function fixFirst() {
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await userEvent.click(await screen.findByRole("button", { name: "Fix with assistant" }));
    await userEvent.click(await screen.findByRole("button", { name: "Accept" }));
}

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

test("the assistant fixes an issue, which leaves the list once its change is accepted", async () => {
    show();
    await text();
    const list = within(screen.getByRole("region", { name: "Issues" }));
    expect(list.getByRole("button", { name: "6 issues" })).toBeTruthy();
    await fixFirst();
    expect(await text()).toContain("start within 10 seconds");
    expect(await list.findByRole("button", { name: "5 issues" })).toBeTruthy();
});

test("an issue opens from the list, the assistant is told which to fix, and one missing something shows where", async () => {
    const asked: unknown[] = [];
    const handlers = documentHandlers({ pace: 1 });
    show({
        ...handlers,
        "documents.ask": (input: unknown) => {
            asked.push(input);
            return handlers["documents.ask"](input);
        },
    });
    await text();
    const list = within(screen.getByRole("region", { name: "Issues" }));
    await userEvent.click(list.getByRole("button", { name: /Missing · 7. Acceptance/ }));
    const missing = sampleDocument().issues.find(({ id }) => id === "i6")!;
    const card = await screen.findByRole("group", { name: missing.summary });
    expect(
        screen.getByRole("button", { name: `Missing: ${missing.summary}` }).getAttribute("aria-expanded"),
    ).toBe("true");
    await userEvent.click(within(card).getByRole("button", { name: "Fix with assistant" }));
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatchObject({ section: "7. Acceptance", quote: null, issue: "i6" });
    expect(await list.findByRole("button", { name: /Fix proposed/ })).toBeTruthy();
    expect(screen.queryByRole("group", { name: missing.summary })).toBeNull();
});

test("who it is for is settled over the text", async () => {
    const handlers = documentHandlers({ pace: 1 });
    const set = vi.fn(handlers["documents.setDetail"]);
    show({ ...handlers, "documents.setDetail": set });
    await text();
    expect(screen.getByRole("button", { name: /^Client\s*Kora Health$/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Bids due/ })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /^Contractor\s*Not chosen yet$/ }));
    await userEvent.type(await screen.findByRole("textbox", { name: "Contractor" }), "Atlas Build");
    await userEvent.keyboard("{Enter}{Escape}");
    await waitFor(() =>
        expect(set).toHaveBeenCalledExactlyOnceWith({
            id: "kora-oran",
            field: "contractor",
            value: "Atlas Build",
        }),
    );
    expect(await screen.findByRole("button", { name: /^Contractor\s*Atlas Build$/ })).toBeTruthy();
    // Nobody bids any more.
    expect(screen.queryByRole("button", { name: /^Bids due/ })).toBeNull();
});

test("a change can be settled while its answer is still being written, and what was looked up folds away", async () => {
    const handlers = documentHandlers({ pace: 1 });
    const settle = vi.fn(handlers["documents.settleEdits"]);
    let find = () => {};
    let finish = () => {};
    const edit = {
        id: "e1",
        section: "8. Penalties",
        before: "The contractor pays penalties if the works are late.",
        after: "The contractor pays 1/3000 of the price for each day.",
        issueId: "i4",
        state: "pending",
    };
    const step = { id: "s1", type: "web", query: "penalties", found: null };
    const steps = [{ ...step, found: [{ title: "Rates", href: "https://example.com/rates" }] }];
    show({
        ...handlers,
        "documents.settleEdits": settle,
        "documents.ask": async function* () {
            yield { type: "step", step } as never;
            await new Promise<void>((resolve) => (find = resolve));
            yield { type: "step", step: steps[0] } as never;
            yield { type: "edit", edit } as never;
            await new Promise<void>((resolve) => (finish = resolve));
            yield {
                type: "done",
                message: { id: "a", from: "assistant", text: "Done.", quote: null, edits: [edit], steps },
            } as never;
        },
    } as never);
    await text();
    await ask("Write the penalties in full");
    expect(await screen.findByText("Searching the web for “penalties”…")).toBeTruthy();
    find();
    const answer = await screen.findByRole("group", { name: "1 change in this answer" });
    expect(answer.textContent).toContain("1/3000");
    await userEvent.click(within(answer).getByRole("button", { name: "Accept the change in 8. Penalties" }));
    expect(await text()).toContain("1/3000");
    expect(settle).not.toHaveBeenCalled();
    finish();
    await waitFor(() =>
        expect(settle).toHaveBeenCalledWith({ id: "kora-oran", edits: ["e1"], state: "accepted" }),
    );
    expect(await screen.findByText("Accepted")).toBeTruthy();
    const looked = screen.getByRole("button", { name: "Looked up 1 thing: web pages" });
    expect(looked.getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(looked);
    expect((await screen.findByRole("link", { name: "Rates" })).getAttribute("href")).toBe(
        "https://example.com/rates",
    );
});

test("the buttons under an answer do what they say, once", async () => {
    const handlers = documentHandlers({ pace: 1, change: withOffers });
    const add = vi.fn(() => ({ id: "n1" }));
    const press = vi.fn();
    const begin = vi.fn((_: unknown) => ({}));
    show({
        ...handlers,
        "knowledge.addNote": add,
        "documents.settleAction": press,
        "interviews.keep": begin,
    } as never);
    await text();
    const buttons = within(screen.getByRole("list", { name: "What you can do next" }));
    await userEvent.click(buttons.getByRole("button", { name: "Save it" }));
    expect(await buttons.findByText("Saved")).toBeTruthy();
    expect(add).toHaveBeenCalledWith({
        title: "Opening dates",
        markdown: "Oran opens in December 2029.",
        projectIds: ["kora"],
    });
    expect(press).toHaveBeenCalledWith({ id: "kora-oran", actionId: "note" });
    await userEvent.click(buttons.getByRole("button", { name: "Set it" }));
    expect(await buttons.findByText("Set")).toBeTruthy();
    await userEvent.click(buttons.getByRole("button", { name: "Send" }));
    expect(await buttons.findByText("Sent")).toBeTruthy();
    await userEvent.click(buttons.getByRole("button", { name: "Start it" }));
    await waitFor(() =>
        expect(begin.mock.calls[0]![0]).toMatchObject({
            projectId: "kora",
            questionId: "need",
            value: "A checklist for the handover",
            answer: null,
        }),
    );
});

test("a button writes a request in another document's chat, and leaves it to be sent", async () => {
    show(documentHandlers({ pace: 1, change: withOffers }));
    await text();
    await userEvent.click(screen.getByRole("button", { name: "Open it" }));
    expect(unsent.read(requestKey("kora-network"))).toEqual({ text: "Say that Oran opens in June." });
});

test("what is written and not sent is there again, and gone once sent", async () => {
    unsent.write(requestKey("kora-oran"), { text: "Write the penalties in full" });
    show();
    await text();
    expect(screen.getByRole("textbox", { name: "Ask for a change or a question" }).textContent).toBe(
        "Write the penalties in full",
    );
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("group", { name: "1 change in this answer" })).toBeTruthy();
    expect(unsent.read(requestKey("kora-oran"))).toBeNull();
});

test("a comparison leads to both passages, and look-ups say where they looked", async () => {
    show(documentHandlers({ pace: 1, change: withOffers }));
    await text();
    const compared = within(screen.getByRole("region", { name: "Compared with Network of 12 hospitals" }));
    expect(compared.getByText("Contradiction")).toBeTruthy();
    expect(compared.getByRole("link", { name: /Oran opens in December/ }).getAttribute("href")).toContain(
        "passage=",
    );
    await userEvent.click(compared.getByRole("button", { name: /1 June 2029/ }));
    expect(screen.queryByText("The text no longer has this passage.")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /^Looked up 2 things: your documents/ }));
    expect(await screen.findByText("Nothing in the knowledge base")).toBeTruthy();
});

test("files go with a request, even without words, and can be taken back", async () => {
    const asked: unknown[] = [];
    const handlers = documentHandlers({ pace: 1 });
    show({
        ...handlers,
        "documents.ask": (input: unknown) => {
            asked.push(input);
            return handlers["documents.ask"](input);
        },
    });
    await text();
    const picker = document.querySelector<HTMLInputElement>('input[type="file"][accept*=".pdf"]')!;
    // The input itself is only drawn, its button is what is pressed.
    await userEvent
        .setup({ pointerEventsCheck: 0 })
        .upload(picker, [new File(["a"], "plan.pdf"), new File(["b"], "notes.md")]);
    const chips = within(await screen.findByRole("list", { name: "Files for this request" }));
    await userEvent.click(chips.getByRole("button", { name: /notes\.md/ }));
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatchObject({
        text: "Read this file and say what it changes in the document.",
        files: [{ key: "users/u/plan.pdf", name: "plan.pdf" }],
    });
    const conversation = within(screen.getByRole("log"));
    expect(await conversation.findByText("plan.pdf")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Files for this request" })).toBeNull();
});

test("a date is typed or picked in a calendar, and saved as one", async () => {
    const handlers = documentHandlers({ pace: 1 });
    const set = vi.fn(handlers["documents.setDetail"]);
    show({ ...handlers, "documents.setDetail": set });
    await text();
    await userEvent.click(screen.getByRole("button", { name: /^Bids due/ }));
    const field = await screen.findByRole("textbox", { name: "Bids due" });
    await userEvent.clear(field);
    await userEvent.type(field, "20/02/2027{Enter}");
    await waitFor(() =>
        expect(set).toHaveBeenLastCalledWith({ id: "kora-oran", field: "dueOn", value: "2027-02-20" }),
    );
    expect(screen.getByRole("button", { name: /^Bids due\s*20 Feb 2027$/ })).toBeTruthy();
});

test("stopping an answer takes back what it proposed", async () => {
    const handlers = documentHandlers({ pace: 1 });
    show({
        ...handlers,
        "documents.ask": async function* () {
            yield {
                type: "edit",
                edit: {
                    id: "e1",
                    section: "8. Penalties",
                    before: "The contractor pays penalties if the works are late.",
                    after: "None.",
                    issueId: null,
                    state: "pending",
                },
            } as never;
            await new Promise(() => {});
        },
    } as never);
    await text();
    await ask("Write the penalties in full");
    await screen.findByRole("group", { name: "1 change in this answer" });
    await userEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(screen.queryByRole("group", { name: "1 change in this answer" })).toBeNull();
    expect(document.querySelector(".change-old")).toBeNull();
});

test("an agent asks for a change, and what it proposes waits in the text", async () => {
    show();
    await text();
    await ask("Give every deadline a date");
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
    const request = { ref: "Ask for a change or a question", action: "setValue", args: ["Draw the front"] };
    await agent.act({ steps: [request] });
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Drawing the image…")).toBeTruthy();
    const bar = await screen.findByRole("group", { name: /proposed changes/ });
    // In the text, and in the answer.
    expect(screen.getAllByRole("img", { name: "The plan at dusk" })).toHaveLength(2);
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
    expect(await screen.findByText("The text was checked after the last edit.")).toBeTruthy();
    await fixFirst();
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
    await fixFirst();
    const button = await screen.findByRole<HTMLButtonElement>("button", { name: "Check now" });
    await userEvent.click(button);
    expect(await screen.findByText("Checking the text…")).toBeTruthy();
    await waitFor(() => expect(calls).toEqual(["save", "check"]));
    expect(button.getAttribute("aria-disabled")).toBe("true");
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
    await ask("Write the penalties in full");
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
    await fixFirst();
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
    await fixFirst();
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
    expect(await screen.findByRole("textbox", { name: "Ask a question" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /^Client/ }));
    expect((await screen.findByRole<HTMLInputElement>("textbox", { name: "Client" })).disabled).toBe(true);
});

/** The list of questions, unfolded: which list is comes from the test before. */
async function listOf() {
    const list = within(await screen.findByRole("region", { name: "Open questions" }));
    const trigger = list.getByRole("button", { name: /open questions?$/ });
    if (trigger.getAttribute("aria-expanded") === "false") await userEvent.click(trigger);
    return list;
}

test("an open question is answered in the chat, and the assistant is asked to put it in the text", async () => {
    const asked: unknown[] = [];
    const handlers = documentHandlers({ pace: 1, questions: sampleQuestions() });
    show({
        ...handlers,
        "documents.ask": (input: unknown) => {
            asked.push(input);
            return handlers["documents.ask"](input);
        },
    });
    await text();
    const list = await listOf();
    await userEvent.click(list.getByRole("button", { name: /When is the contractor paid/ }));
    await userEvent.click(list.getByRole("button", { name: "Answer" }));
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatchObject({
        answered: "payment",
        text: expect.stringMatching(/^Put this answer in the text\. When is the contractor paid\?/),
    });
    expect(list.queryByRole("button", { name: "Answer" })).toBeNull();
});

test("a question can be dropped, and a colleague's answer put in the text", async () => {
    const asked: unknown[] = [];
    const handlers = documentHandlers({ pace: 1, questions: sampleQuestions() });
    show({
        ...handlers,
        "documents.ask": (input: unknown) => {
            asked.push(input);
            return handlers["documents.ask"](input);
        },
    });
    await text();
    const list = await listOf();
    expect(list.getByText(/Waiting for/)).toBeTruthy();
    await userEvent.click(list.getByRole("button", { name: "Put it in the text" }));
    await waitFor(() => expect(asked).toMatchObject([{ answered: "repair" }]));
    await userEvent.click(list.getByRole("button", { name: /How many beds/ }));
    await userEvent.click(list.getByRole("button", { name: "Remove" }));
    expect(await list.findByRole("button", { name: /2 open questions/ })).toBeTruthy();
});

test("the questions an answer added open from it, and an approved document shows none", async () => {
    const withAsked = (status: "draft" | "approved") =>
        documentHandlers({
            pace: 1,
            questions: sampleQuestions(),
            change: (document) => ({
                ...document,
                status,
                messages: [
                    {
                        id: "a1",
                        from: "assistant",
                        text: "Two things are missing.",
                        quote: null,
                        edits: [],
                        asked: ["When is the contractor paid?", "One that is gone?"],
                    },
                ],
            }),
        });
    show(withAsked("draft"));
    await text();
    await listOf();
    const added = within(screen.getByRole("list", { name: "Asked 2 questions" }));
    expect(added.queryByRole("button", { name: "One that is gone?" })).toBeNull();
    await userEvent.click(added.getByRole("button", { name: "When is the contractor paid?" }));
    expect((await listOf()).getByRole("form", { name: "When is the contractor paid?" })).toBeTruthy();
    cleanup();
    show(withAsked("approved"));
    await text();
    expect(screen.queryByRole("region", { name: "Open questions" })).toBeNull();
});
