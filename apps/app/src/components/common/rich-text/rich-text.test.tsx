import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Editor } from "@tiptap/react";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import type { Tag } from "@ouvrage/shared";
import { withApp } from "@/test/stories";
import { RichText } from "./rich-text";
import { RichTextLine, RichTextView } from "./rich-text-view";

const agent = createAgent();
const KARIM: Tag = { type: "person", name: "Karim Meziane", email: "karim@example.com" };
const FLEET: Tag = {
    type: "document",
    id: "d1",
    title: "Fleet [2027]",
    kind: "cdc",
    project: { id: "p1", name: "Sahara" },
};

function show(initial = "", onSubmit = vi.fn()) {
    const values: string[] = [];
    function Page() {
        const [value, setValue] = useState(initial);
        return (
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    onSubmit();
                }}
            >
                <RichText
                    aria-label="Need"
                    value={value}
                    onValueChange={(next) => {
                        values.push(next);
                        setValue(next);
                    }}
                />
            </form>
        );
    }
    render(
        withApp("/", {
            "tags.search": (input: unknown) =>
                (input as { kind: string }).kind === "people" ? [KARIM] : [FLEET],
        })(() => <Page />, {} as never),
    );
    return { values, onSubmit };
}

/** ProseMirror takes pasted text as typed; jsdom has no way to type into it. */
async function paste(text: string) {
    const field = await screen.findByRole("textbox", { name: "Need" });
    await userEvent.click(field);
    await userEvent.paste(text);
}

test("an agent can read and fill it, and Markdown shows as what it says", async () => {
    show();
    const field = await screen.findByRole("textbox", { name: "Need" });
    const result = await agent.act({
        steps: [{ ref: "Need", action: "setValue", args: ["**300** trucks\n\n- red\n- blue"] }],
    });
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => expect(field.querySelector("strong")?.textContent).toBe("300"));
    expect(field.querySelectorAll("li")).toHaveLength(2);
});

test("the bar over the field formats what is selected, and shows what it is", async () => {
    const { values } = show("500 trucks");
    const field = await screen.findByRole("textbox", { name: "Need" });
    await userEvent.click(field);
    (field as unknown as { editor: Editor }).editor.commands.selectAll();
    await userEvent.click(screen.getByRole("button", { name: "Bold" }));
    await waitFor(() => expect(values.at(-1)).toBe("**500 trucks**"));
    await userEvent.click(screen.getByRole("button", { name: "Bulleted list" }));
    await waitFor(() => expect(values.at(-1)).toBe("- **500 trucks**"));
    const list = screen.getByRole("button", { name: "Bulleted list" });
    await waitFor(() => expect(list.getAttribute("aria-pressed")).toBe("true"));
    await userEvent.click(list);
    await waitFor(() => expect(values.at(-1)).toBe("**500 trucks**"));
    await userEvent.click(screen.getByRole("button", { name: "Link" }));
    expect(await screen.findByRole("textbox", { name: "Link address" })).toBeTruthy();
});

test("a text of its own takes titles as they are typed, and a field doesn't", async () => {
    const heading = async (page: boolean) => {
        let editor: Editor | undefined;
        const { unmount } = render(
            withApp("/")(
                () => <RichText page={page} aria-label="Text" value="" onValueChange={() => {}} />,
                {} as never,
            ),
        );
        const field = await screen.findByRole("textbox", { name: "Text" });
        editor = (field as unknown as { editor: Editor }).editor;
        // What a key does: the rules that turn Markdown into blocks only run from here.
        for (const char of "## Title") {
            const { view } = editor;
            const { from, to } = view.state.selection;
            const insert = () => view.state.tr.insertText(char, from, to);
            if (!view.someProp("handleTextInput", (handle) => handle(view, from, to, char, insert)))
                view.dispatch(insert());
        }
        const found = field.querySelector("h2")?.textContent;
        unmount();
        return found;
    };
    expect(await heading(true)).toBe("Title");
    expect(await heading(false)).toBeUndefined();
});

test("a text of its own has a menu for each block, and the keyboard opens it", async () => {
    const values: string[] = [];
    render(
        withApp("/")(
            () => (
                <RichText
                    page
                    aria-label="Text"
                    value={"First\n\nSecond"}
                    onValueChange={(value) => values.push(value)}
                />
            ),
            {} as never,
        ),
    );
    (await screen.findByRole("textbox", { name: "Text" })).focus();
    await userEvent.keyboard("{Control>}/{/Control}");
    await screen.findByRole("menu");
    expect(screen.getByRole("button", { name: "Add below", hidden: true })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: /^Ask for a change/ })).toBeNull();
    await userEvent.click(screen.getByRole("menuitem", { name: /^Move down/ }));
    await waitFor(() => expect(values.at(-1)).toBe("Second\n\nFirst"));
});

test("+ opens the list of blocks, even when the text has lost the focus", async () => {
    render(
        withApp("/")(
            () => <RichText page aria-label="Text" value="First" onValueChange={() => {}} />,
            {} as never,
        ),
    );
    (await screen.findByRole("textbox", { name: "Text" })).focus();
    await userEvent.keyboard("{Control>}/{/Control}");
    await screen.findByRole("menu");
    await userEvent.keyboard("{Escape}");
    const add = screen.getByRole("button", { name: "Add below" });
    add.focus();
    await userEvent.click(add);
    expect(await screen.findByRole("option", { name: /^Table/ })).toBeTruthy();
});

test.each([
    ["@", "Karim Meziane", "[@Karim Meziane](person:karim%40example.com)"],
    ["#", "Fleet [2027]", "(document:p1/d1)"],
])("%s tags, as a link in the Markdown", async (char, name, link) => {
    const { values } = show();
    await paste(char);
    await userEvent.click(await screen.findByRole("option", { name: new RegExp(name.slice(0, 5)) }));
    await waitFor(() => expect(values.at(-1)).toContain(link));
});

test("tags and marks show in text that is only read", async () => {
    const markdown = "Ask [@Karim](person:karim%40example.com) about [#Fleet](document:p1/d1), **soon**";
    render(
        withApp("/", {})(
            () => (
                <>
                    <RichTextView markdown={markdown} />
                    <p data-testid="line">
                        <RichTextLine markdown={`${markdown}\n\n- now`} />
                    </p>
                </>
            ),
            {} as never,
        ),
    );
    expect((await screen.findByRole("link", { name: "#Fleet" })).getAttribute("href")).toBe(
        "/projects/p1/documents/d1",
    );
    expect(screen.getByTestId("line").textContent).toBe("Ask @Karim about #Fleet, soon now");
    expect(screen.getByTestId("line").querySelector("a")).toBeNull();
});
