import { useState, type ReactNode } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { AppToaster } from "@/components/shell/app-toaster";
import { knowledgeHandlers } from "@/test/knowledge";
import { withApp } from "@/test/stories";
import { EntryPage } from "./entry-page";
import { KnowledgePage } from "./knowledge-page";
import type { KnowledgeView } from "./knowledge-view";
import { NotePage } from "./note-page";
import { ProjectKnowledge } from "./project-knowledge";
import { SourcePage } from "./source-page";

vi.mock("@/libs/upload", () => ({
    upload: async (_: unknown, { name, size }: File) => ({ key: "users/u1/a/b", name, size, mime: "" }),
}));

let approve = false;
const agent = createAgent({ allow: (step) => !step.confirm || approve });

beforeEach(() => {
    approve = false;
    localStorage.clear();
});

function Page({ start = {} }: { start?: KnowledgeView }) {
    const [view, setView] = useState(start);
    return <KnowledgePage view={view} onViewChange={setView} />;
}

const show = (page: ReactNode, handlers = {}) =>
    render(
        withApp("/knowledge", { ...knowledgeHandlers(), ...handlers })(
            () => (
                <>
                    {page}
                    <AppToaster />
                </>
            ),
            {} as never,
        ),
    );
const rows = () => screen.getAllByRole("link").filter((link) => link.closest("tbody"));

test("every control has a name, and a search counts and lists both parts", async () => {
    show(<Page />);
    await screen.findByRole("link", { name: "Purchasing procedure 2026" });
    // The entry called "closed" lists the tabs that aren't open; it isn't a control.
    for (const entry of agent.snapshot().filter((item) => !item.offPage && item.component !== "closed"))
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();

    const result = await agent.act({
        steps: [{ ref: "Search the knowledge base", action: "setValue", args: ["host"] }],
    });
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => expect(rows().map((row) => row.textContent)).toEqual(["Hosting and security rules"]));
    await userEvent.click(screen.getByRole("tab", { name: "Ouvrage 1" }));
    const link = await screen.findByRole("link", { name: "Where to host a system and its data" });
    expect(link.getAttribute("href")).toBe("/knowledge/ouvrage/digital/hosting-data");
});

test("an area narrows Ouvrage's entries", async () => {
    show(<Page start={{ origin: "ouvrage" }} />);
    await screen.findByRole("link", { name: "Ambiguous words to avoid" });
    await userEvent.click(screen.getByRole("radio", { name: /Building and works/ }));
    await waitFor(() =>
        expect(rows().map((row) => row.textContent)).toEqual(["Soil survey before the works"]),
    );
});

test("both lists load more as they scroll, and the counts are those of everything", async () => {
    const reach: (() => void)[] = [];
    vi.stubGlobal(
        "IntersectionObserver",
        class {
            constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
                reach.push(() => callback([{ isIntersecting: true }]));
            }
            observe() {}
            disconnect() {}
        },
    );
    const cursors: unknown[] = [];
    show(<Page start={{ origin: "ouvrage" }} />, {
        "knowledge.entries": (input: unknown) => {
            const start = (input as { cursor?: number }).cursor ?? 0;
            cursors.push(start);
            return {
                entries: [0, 1].map((index) => ({
                    id: `craft/e${start + index}`,
                    area: "craft",
                    title: `Entry ${start + index}`,
                    summary: "",
                })),
                next: start < 2 ? start + 2 : null,
                total: 4,
                counts: { craft: 4 },
            };
        },
    });
    await screen.findByRole("link", { name: "Entry 1" });
    expect(screen.getByRole("tab", { name: "Ouvrage 4" })).toBeTruthy();
    expect(rows()).toHaveLength(2);
    reach.at(-1)!();
    await screen.findByRole("link", { name: "Entry 3" });
    expect(rows()).toHaveLength(4);
    expect(cursors).toEqual([0, 2]);
    vi.unstubAllGlobals();
});

test("a chosen file is stored, added to where it was dropped, and shows as being read", async () => {
    const handlers = knowledgeHandlers([]);
    const added = vi.fn(handlers["knowledge.addFile"]);
    show(<Page />, { ...handlers, "knowledge.addFile": added });
    await screen.findByText(/Nothing here yet/);
    const input = document.querySelector<HTMLInputElement>("input[type=file]")!;
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    await user.upload(input, new File(["x"], "Rules.pdf", { type: "application/pdf" }));
    expect(await screen.findByRole("link", { name: "Rules" })).toBeTruthy();
    expect(screen.getByText("Being read")).toBeTruthy();
    expect(added.mock.calls[0]![0]).toMatchObject({
        projectIds: [],
        file: { key: "users/u1/a/b", name: "Rules.pdf" },
    });
});

test("removing waits for a person, then takes the row away", async () => {
    show(<Page />);
    await screen.findByRole("link", { name: "Words we use" });
    await userEvent.click(screen.getByRole("button", { name: "Actions for Words we use" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Remove" }));
    const remove = {
        steps: [{ ref: "Remove “Words we use”?", action: "press", args: ["Delete it"] }],
    };
    await screen.findByRole("alertdialog");
    expect((await agent.act(remove)).ok).toBe(false);
    expect(screen.getByRole("link", { name: "Words we use", hidden: true })).toBeTruthy();
    approve = true;
    const result = await agent.act(remove);
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => expect(screen.queryByRole("link", { name: "Words we use" })).toBeNull());
});

test("an agent can write a note, and what is typed survives leaving the page", async () => {
    const handlers = knowledgeHandlers([]);
    const added = vi.fn(handlers["knowledge.addNote"]);
    const done = vi.fn();
    const page = () => show(<NotePage onDone={done} />, { "knowledge.addNote": added });
    const { unmount } = page();
    await screen.findByRole("textbox", { name: "Title" });
    const result = await agent.act({
        steps: [
            { ref: "Title", action: "setValue", args: ["Words we use"] },
            { ref: "Note", action: "setValue", args: ["# Words\n\n**Client**, never customer."] },
        ],
    });
    expect(result.ok, result.error?.message).toBe(true);
    unmount();

    page();
    expect((await screen.findByRole<HTMLInputElement>("textbox", { name: "Title" })).value).toBe(
        "Words we use",
    );
    expect(screen.getByRole("heading", { name: "Words" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Add note" }));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(added.mock.calls[0]![0]).toEqual({
        projectIds: [],
        title: "Words we use",
        markdown: "# Words\n\n**Client**, never customer.",
    });
    expect(localStorage.length).toBe(0);
});

test("several files are added without a note, with the tags chosen", async () => {
    const handlers = knowledgeHandlers([]);
    const file = vi.fn(handlers["knowledge.addFile"]);
    const note = vi.fn(handlers["knowledge.addNote"]);
    const done = vi.fn();
    show(<NotePage project={{ id: "kora", name: "Kora Hospital Network" }} onDone={done} />, {
        "knowledge.addFile": file,
        "knowledge.addNote": note,
    });
    await screen.findByRole("button", { name: /^Upload files/ });
    const input = document.querySelector<HTMLInputElement>("input[type=file]")!;
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const pdf = (name: string) => new File(["x"], name, { type: "application/pdf" });
    await user.upload(input, [pdf("Rules.pdf"), pdf("Plan.pdf")]);
    await user.upload(input, pdf("Brief.pdf"));
    expect(within(screen.getByRole("list", { name: "Files to add" })).getAllByRole("listitem")).toHaveLength(
        3,
    );
    await user.click(screen.getByRole("button", { name: "Remove the tag Kora Hospital Network" }));
    await user.click(screen.getByRole("button", { name: "Tag projects" }));
    await user.click(await screen.findByRole("checkbox", { name: "Atlas Digital Bank" }));
    await user.keyboard("{Escape}");

    const title = screen.getByRole("textbox", { name: "Title" });
    await user.type(title, "Half a note");
    await user.click(screen.getByRole("button", { name: "Add note and 3 files" }));
    expect(await screen.findByText("This can't be blank.")).toBeTruthy();
    expect(done).not.toHaveBeenCalled();
    await user.clear(title);
    await user.click(screen.getByRole("button", { name: "Add 3 files" }));
    await waitFor(() => expect(file).toHaveBeenCalledTimes(3));
    expect(file.mock.calls.map(([input]) => input)).toMatchObject(
        ["Rules.pdf", "Plan.pdf", "Brief.pdf"].map((name) => ({ file: { name }, projectIds: ["atlas"] })),
    );
    expect(done).toHaveBeenCalledOnce();
    expect(note).not.toHaveBeenCalled();
});

test("a file shows its summary, its text with its tables, and a way to the original", async () => {
    show(<SourcePage id="sample-purchasing" edit={false} onEditChange={() => {}} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Purchasing procedure 2026" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Approved by" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "1. Who approves what" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open the file" })).toBeTruthy();
});

test("a file that couldn't be read can be read again", async () => {
    show(<SourcePage id="src-failed" edit={false} onEditChange={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Read the file" }));
    expect(await screen.findByText(/This file is being read/)).toBeTruthy();
});

test("an entry gives its sources and says when it has to be checked", async () => {
    show(<EntryPage id="building/soil-survey" />);
    expect(await screen.findByText(/Have it checked before relying on it/)).toBeTruthy();
    expect(screen.getByText("November 30, 2026")).toBeTruthy();
    const source = screen.getByRole("link", { name: "Survey practice, a summary" });
    expect(source.getAttribute("href")).toBe("https://example.com/soil");
    expect(screen.getByText(/not legal advice/)).toBeTruthy();
});

test("a project's tag keeps what is tagged with it, also for what is added then", async () => {
    const handlers = knowledgeHandlers();
    const added = vi.fn(handlers["knowledge.addFile"]);
    show(<Page />, { ...handlers, "knowledge.addFile": added });
    await screen.findByRole("link", { name: "Words we use" });
    const row = screen.getByRole("link", { name: "Scan of the 2019 contract" }).closest("tr")!;
    expect(within(row).getByText("Atlas Digital Bank").className).toContain("sr-only");
    await userEvent.click(
        within(row).getByRole("button", { name: "Show what is tagged Kora Hospital Network" }),
    );
    await waitFor(() => expect(screen.queryByRole("link", { name: "Words we use" })).toBeNull());
    expect(screen.getByRole("link", { name: "Notes from the visit to the Oran site" })).toBeTruthy();

    const input = document.querySelector<HTMLInputElement>("input[type=file]")!;
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    await user.upload(input, new File(["x"], "Plan.pdf", { type: "application/pdf" }));
    expect(await screen.findByRole("link", { name: "Plan" })).toBeTruthy();
    expect(added.mock.calls[0]![0]).toMatchObject({ projectIds: ["kora"] });

    await userEvent.click(screen.getByRole("button", { name: "Show everything" }));
    expect(await screen.findByRole("link", { name: "Words we use" })).toBeTruthy();
});

test("an agent can tag something with several projects", async () => {
    const handlers = knowledgeHandlers();
    const tagged = vi.fn(handlers["knowledge.tag"]);
    show(<SourcePage id="src-unread" edit={false} onEditChange={() => {}} />, {
        ...handlers,
        "knowledge.tag": tagged,
    });
    await userEvent.click(await screen.findByRole("button", { name: "Tag projects" }));
    await screen.findByRole("checkbox", { name: "Kora Hospital Network" });
    const result = await agent.act({
        steps: [
            { ref: "Kora Hospital Network", action: "setChecked", args: [true] },
            { ref: "Atlas Digital Bank", action: "setChecked", args: [true] },
        ],
    });
    expect(result.ok, result.error?.message).toBe(true);
    expect(tagged).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(tagged).toHaveBeenCalledOnce());
    expect(tagged.mock.calls[0]![0]).toEqual({ id: "src-unread", projectIds: ["kora", "atlas"] });
    expect(await screen.findByText("Kora Hospital Network")).toBeTruthy();
});

test("a project shows what was given to it, and the way to the rest", async () => {
    show(<ProjectKnowledge projectId="kora" />);
    const given = await screen.findByRole("link", { name: /Notes from the visit/ });
    expect(given.getAttribute("href")).toBe("/knowledge/company/sample-kora-brief");
    expect(screen.getByRole("link", { name: /And 4 other items/ }).getAttribute("href")).toBe("/knowledge");
});

test("tags of knowledge lead to their page", async () => {
    show(
        <RichTextView markdown="See [#Hosting](knowledge:ouvrage/digital%2Fhosting-data) and [#Rules](knowledge:company/s1)" />,
    );
    const paragraph = (await screen.findByText(/^See/)).closest("p")!;
    expect(
        within(paragraph)
            .getAllByRole("link")
            .map((link) => [link.getAttribute("href"), link.getAttribute("target")]),
    ).toEqual([
        ["/knowledge/ouvrage/digital/hosting-data", "_blank"],
        ["/knowledge/company/s1", "_blank"],
    ]);
});

test("pressed, a file is shown over the page, with the way to its own", async () => {
    show(
        <RichTextView markdown="See [#Notes](knowledge:company/sample-kora-brief), [#Gone](knowledge:company/nope)" />,
    );
    await userEvent.click(await screen.findByRole("link", { name: "#Notes" }));
    const dialog = await screen.findByRole("dialog", { name: "Notes from the visit to the Oran site" });
    const page = within(dialog).getByRole("link", { name: "Open in new page" });
    expect([page.getAttribute("href"), page.getAttribute("target")]).toEqual([
        "/knowledge/company/sample-kora-brief",
        "_blank",
    ]);
    await userEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(screen.getByRole("link", { name: "#Gone" }));
    expect(
        await screen.findByRole("dialog", { name: "This file or note doesn't exist any more." }),
    ).toBeTruthy();
});
