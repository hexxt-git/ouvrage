import { TextSelection, type Transaction } from "@tiptap/pm/state";
import { Editor } from "@tiptap/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { ProposedEdit, ReviewIssue } from "@ouvrage/shared";
import { RICH_DOCUMENT } from "@/test/rich-document";
import { blocksAt, blocksFrom, deleteBlocks, duplicateBlocks, moveBlocks, putBlocks } from "./block-moves";
import { editorExtensions } from "./extensions";
import { closeFind, findOf, openFind, replaceAllFound, replaceFound, searchFor, stepFind } from "./find";
import { foldAll, foldsOf, setFolded, unfoldAt } from "./folds";
import {
    acceptChanges,
    openIssue,
    proposedIn,
    proposeEdits,
    rejectChanges,
    reviewOf,
    setIssues,
} from "./review";
import { showText } from "./show-text";
import {
    alignSpan,
    clearSpan,
    duplicateSpan,
    insertAt,
    moveRows,
    moveSpan,
    removeSpan,
    setHeader,
    setWidths,
    tableAt,
    type TableAt,
} from "./table-commands";

let editor: Editor;
const open = (content: string) => {
    editor?.destroy();
    editor = new Editor({ extensions: editorExtensions, content, contentType: "markdown" });
};
const markdown = () => editor.getMarkdown();
const place = (text: string) => {
    let found = -1;
    editor.state.doc.descendants((node, position) => {
        const at = node.isText ? node.text!.indexOf(text) : -1;
        if (found < 0 && at >= 0) found = position + at;
    });
    expect(found, `"${text}" is in the text`).toBeGreaterThanOrEqual(0);
    return found;
};
const caret = (text: string) => editor.commands.setTextSelection(place(text));
/** The block of the document a text is in. */
const blockOf = (text: string) => editor.state.doc.resolve(place(text)).before(1);
const folded = () => {
    const { sections, folded } = foldsOf(editor.state);
    return sections.filter(({ id }) => folded.has(id)).map(({ text }) => text);
};
const fold = (text: string) =>
    setFolded(
        editor,
        foldsOf(editor.state).sections.filter((section) => section.text === text),
        true,
    );

const TABLE = `| A | B | C |
| --- | --- | ---: |
| a1 | b1 | 1 |
| a2 | b2 | 2 |
`;
function change(run: (tr: Transaction, at: TableAt) => unknown) {
    const { tr, doc } = editor.state;
    run(tr, tableAt(doc, 0)!);
    editor.view.dispatch(tr);
    return markdown().trim().split("\n");
}

beforeEach(() => open(RICH_DOCUMENT));
afterEach(() => editor.destroy());

test("one of everything comes back as it was, and an edit changes its own line only", () => {
    expect(markdown()).toBe(RICH_DOCUMENT);
    editor.commands.insertContentAt(place("30 seats"), "About ");
    const [before, after] = [RICH_DOCUMENT.split("\n"), markdown().split("\n")];
    expect(after).toHaveLength(before.length);
    expect(after.filter((line, at) => line !== before[at])).toEqual([
        "| Waiting room | About 30 seats<br>**Step-free** access |  | 60 |",
    ]);
});

test("rows and columns are added, moved, copied, aligned and removed", () => {
    open(TABLE);
    expect(change((tr, at) => insertAt(tr, at, "row", 2))).toEqual([
        "| A | B | C |",
        "| --- | --- | ---: |",
        "| a1 | b1 | 1 |",
        "|  |  |  |",
        "| a2 | b2 | 2 |",
    ]);
    open(TABLE);
    expect(change((tr, at) => moveSpan(tr, at, { axis: "column", from: 0, to: 0 }, 3))[2]).toBe(
        "| b1 | 1 | a1 |",
    );
    expect(change((tr, at) => moveSpan(tr, at, { axis: "row", from: 2, to: 2 }, 1))[2]).toBe(
        "| b2 | 2 | a2 |",
    );
    expect(change((tr, at) => duplicateSpan(tr, at, { axis: "column", from: 1, to: 1 }))[1]).toBe(
        "| --- | ---: | ---: | --- |",
    );
    expect(change((tr, at) => alignSpan(tr, at, { axis: "column", from: 0, to: 0 }, "center"))[1]).toBe(
        "| :---: | ---: | ---: | --- |",
    );
    expect(change((tr, at) => clearSpan(tr, at, { axis: "row", from: 1, to: 1 }))[2]).toBe("|  |  |  |  |");
    expect(change((tr, at) => removeSpan(tr, at, { axis: "column", from: 1, to: 3 }))).toEqual([
        "| B |",
        "| :---: |",
        "|  |",
        "| b1 |",
    ]);
    expect(change((tr, at) => removeSpan(tr, at, { axis: "row", from: 0, to: 2 }))).toEqual([""]);
});

test("the header stays on top, until it is turned off", () => {
    open(TABLE);
    const row = { axis: "row", from: 0, to: 0 } as const;
    expect(moveSpan(editor.state.tr, tableAt(editor.state.doc, 0)!, row, 2)).toBe(false);
    expect(change((tr, at) => setHeader(tr, at, false)).slice(0, 4)).toEqual([
        "<!-- table: no header -->",
        "|  |  |  |",
        "| --- | --- | ---: |",
        "| A | B | C |",
    ]);
    caret("a1");
    moveRows(editor, -1);
    expect(markdown().split("\n")[3]).toBe("| a1 | b1 | 1 |");
    expect(editor.state.selection.$from.parent.textContent).toBe("a1");
});

test("widths are kept above the table, and a new column gets one too", () => {
    open(TABLE);
    expect(change((tr, at) => setWidths(tr, at.position, [100, 200, 300]))[0]).toBe(
        "<!-- table: widths 100 200 300 -->",
    );
    expect(change((tr, at) => insertAt(tr, at, "column", 1))[0]).toBe(
        "<!-- table: widths 100 140 200 300 -->",
    );
    expect(change((tr, at) => insertAt(tr, at, "row", 3))[0]).toBe("<!-- table: widths 100 140 200 300 -->");
    expect(change((tr, at) => setWidths(tr, at.position, [null, null, null, null]))[0]).toBe(
        "| A |  | B | C |",
    );
});

test("a table pasted with merged cells is made whole", () => {
    open("Text\n");
    editor.view.pasteHTML(
        `<table><tr><td colspan="2"><b>Site</b></td></tr><tr><td rowspan="2">A</td><td>1</td></tr><tr><td>2</td></tr></table>`,
        // jsdom has no events for the clipboard.
        new Event("paste") as ClipboardEvent,
    );
    const rows = markdown()
        .split("\n")
        .filter((line) => line.startsWith("|"));
    expect(new Set(rows.map((row) => row.split("|").length))).toEqual(new Set([4]));
    // The header is empty: the first row doesn't read like one.
    expect(rows).toHaveLength(5);
});

test("a section folds down to the next heading of its level", () => {
    fold("2. Rooms");
    expect(folded()).toEqual(["2. Rooms"]);
    const hidden = [...editor.view.dom.querySelectorAll(".folded-away")].map(
        ({ textContent }) => textContent,
    );
    expect(hidden.join(" ")).toContain("2.2 Wide table");
    expect(hidden.join(" ")).not.toContain("3. Equipment");
    expect(markdown()).toBe(RICH_DOCUMENT);
});

test("the caret and whoever looks for a place open what hides it", () => {
    fold("2. Rooms");
    caret("30 seats");
    expect(folded()).toEqual([]);
    foldAll(editor, true);
    expect(folded()).toEqual(
        expect.arrayContaining(["1. Purpose", "2. Rooms", "2.1 Surfaces", "4. Delivery"]),
    );
    unfoldAt(editor, place("30 seats"));
    expect(folded()).not.toContain("2. Rooms");
    expect(folded()).not.toContain("2.1 Surfaces");
    expect(folded()).toContain("2.2 Wide table");
    fold("2. Rooms");
    searchFor(editor, "");
    openFind(editor);
    searchFor(editor, "oxygen");
    const { matches, current } = findOf(editor);
    unfoldAt(editor, matches[current]!.from);
    expect(folded()).not.toContain("2. Rooms");
});

test("a folded section moves, is copied and goes as one", () => {
    fold("2. Rooms");
    const headings = () => markdown().match(/^## .*/gm);
    moveBlocks(editor, blocksFrom(editor.state, blockOf("2. Rooms")), 1);
    expect(headings()).toEqual(["## 1. Purpose", "## 3. Equipment", "## 2. Rooms", "## 4. Delivery"]);
    expect(markdown()).toMatch(/Works \| July[^]*## 4\. Delivery/);
    expect(folded()).toEqual(["2. Rooms"]);
    editor.commands.undo();
    expect(markdown()).toBe(RICH_DOCUMENT);
    duplicateBlocks(editor, blocksFrom(editor.state, blockOf("4. Delivery")));
    expect(headings()!.filter((heading) => heading === "## 4. Delivery")).toHaveLength(2);
    editor.commands.undo();
    fold("2. Rooms");
    deleteBlocks(editor, blocksFrom(editor.state, blockOf("2. Rooms")));
    expect(markdown()).not.toContain("Wide table");
    expect(headings()).toHaveLength(3);
});

test("blocks go where they are put, several at once, and an item out of its list takes a list along", () => {
    const { doc } = editor.state;
    const from = place("Monitors older");
    editor.view.dispatch(
        editor.state.tr.setSelection(TextSelection.create(doc, from, place("The list is in annex") + 3)),
    );
    const blocks = blocksAt(editor.state, editor.state.doc.resolve(from).before(1));
    putBlocks(editor, blocks, blockOf("3. Equipment"));
    const text = markdown();
    expect(text.indexOf("Monitors older")).toBeLessThan(text.indexOf("annex B"));
    expect(text.indexOf("annex B")).toBeLessThan(text.indexOf("3. Equipment"));
    editor.commands.undo();
    expect(markdown()).toBe(RICH_DOCUMENT);
    const item = editor.state.doc.resolve(place("Beds"));
    putBlocks(editor, blocksFrom(editor.state, item.before(item.depth - 1)), blockOf("4. Delivery"));
    expect(markdown()).toMatch(/---\n\n1\. Beds\n\n## 4\. Delivery/);
});

test("what somebody else wrote doesn't move the caret, open a section or become a step to undo", () => {
    caret("within 14");
    fold("2. Rooms");
    const words = () =>
        editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.from + 9);
    showText(
        editor,
        RICH_DOCUMENT.replace("Two reviews", "Three reviews").replace(
            "## 1. Purpose",
            "## 1. Purpose\n\nAdded.",
        ),
    );
    expect(markdown()).toContain("Three reviews");
    expect(words()).toBe("within 14");
    expect(folded()).toEqual(["2. Rooms"]);
    expect(editor.can().undo()).toBe(false);
});

test("words are found without accents or case, and replaced in one step", () => {
    open("# Été\n\nUn été, deux étés.\n\n| ETE |\n| --- |\n| été |\n");
    openFind(editor);
    searchFor(editor, "ete");
    expect(findOf(editor).matches).toHaveLength(5);
    const first = findOf(editor).current;
    stepFind(editor, -1);
    expect(findOf(editor).current).toBe((first + 4) % 5);
    stepFind(editor, 1);
    replaceFound(editor, "Hiver");
    expect(markdown()).toContain("# Hiver");
    expect(findOf(editor)).toMatchObject({ current: 0 });
    expect(replaceAllFound(editor, "hiver")).toBe(4);
    expect(markdown()).toContain("Un hiver, deux hivers.");
    editor.commands.undo();
    expect(markdown()).toContain("Un été, deux étés.");
    closeFind(editor);
    expect(findOf(editor).open).toBe(false);
});

const issue = (section: string, quote: string): ReviewIssue => ({
    id: "x",
    category: "ambiguity",
    section,
    quote,
    summary: "",
    explanation: "",
    dismissed: false,
    against: null,
});
const edit = (section: string, before: string, after: string): ProposedEdit => ({
    id: "e",
    section,
    before,
    after,
    issueId: null,
    state: "pending",
});

test("a list is replaced whole by a table, or taken out", () => {
    const write = () =>
        editor.commands.setContent(
            "## Users\n\nWho uses it.\n\n- **Patients.** They book.\n- Doctors.\n\nEnd.\n",
            {
                contentType: "markdown",
            },
        );
    write();
    const before = "Patients. They book.\nDoctors.";
    const after = "| Who | What |\n| --- | --- |\n| Patients | They book |";
    proposeEdits(editor, [{ ...edit("Users", before, after), blocks: true }]);
    const [change] = reviewOf(editor.state).changes;
    expect(editor.view.dom.querySelector("ul.change-old, .change-old ul")).not.toBeNull();
    acceptChanges(editor, [change!]);
    expect(markdown()).toMatch(/Who uses it\.\n\n\| Who[^\n]+\n\|[ -|]+\n\| Patients[^\n]+\n\nEnd\./);
    write();
    proposeEdits(editor, [{ ...edit("Users", before, ""), blocks: true }]);
    acceptChanges(editor, reviewOf(editor.state).changes);
    expect(markdown()).toMatch(/Who uses it\.\n\nEnd\./);
});

test("a change leaves the formatting and the links of the words that stay, and takes a whole line first", () => {
    editor.commands.setContent(
        "## Users {#users}\n\nDoctors.\n\n**Wait**: see [the minutes](https://example.com/a) for 10 days.\n\nDoctor\n",
        { contentType: "markdown" },
    );
    const propose = (...edits: [string, string][]) =>
        proposeEdits(
            editor,
            edits.map(([before, after], at) => ({ ...edit("Users {#users}", before, after), id: `e${at}` })),
        );
    propose(
        ["Wait: see the minutes for 10 days.", "Wait: see the minutes for 12 working days."],
        ["Doctor", "Nurse"],
        [" {#users}", ""],
    );
    acceptChanges(editor, reviewOf(editor.state).changes);
    expect(markdown()).toContain("**Wait**: see [the minutes](https://example.com/a) for 12 working days.");
    expect(markdown()).toContain("Doctors.");
    expect(markdown()).toMatch(/## Users\n[\s\S]*Nurse/);
});

test("an issue a change settles is shown by the change alone, and several additions to a section all stand", () => {
    const own = issue("2.1 Surfaces", "30 seats");
    const missing = { ...issue("4. Delivery", ""), id: "m", quote: null, category: "missing" as const };
    setIssues(editor, [own, missing]);
    const add = (id: string, after: string) => ({ ...edit("4. Delivery", "", after), id, settles: ["m"] });
    proposeEdits(editor, [
        { ...edit("2.1 Surfaces", "30 seats", "40 seats"), settles: ["x"] },
        add("a", "First."),
        add("b", "Second."),
    ]);
    const review = () => reviewOf(editor.state);
    expect(review().open).toEqual([]);
    expect(proposedIn(review()).map(({ issue }) => issue.id)).toEqual(["x", "m", "m"]);
    expect(review().changes).toHaveLength(3);
    rejectChanges(editor, [review().changes[0]!]);
    expect(review().open.map(({ id }) => id)).toEqual(["x"]);
    acceptChanges(editor, review().changes);
    expect(markdown()).toMatch(/First\.\n\nSecond\./);
});

test("an issue goes with the words an accepted change rewrites, even if nobody said it settles it", () => {
    setIssues(editor, [issue("2.1 Surfaces", "30 seats")]);
    const ids = () => reviewOf(editor.state).open.map(({ id }) => id);
    expect(ids()).toEqual(["x"]);
    proposeEdits(editor, [edit("2.1 Surfaces", "30 seats", "30 or 40 seats")]);
    expect(ids()).toEqual(["x"]);
    acceptChanges(editor, reviewOf(editor.state).changes);
    expect(ids()).toEqual([]);
    editor.commands.undo();
    expect(ids()).toEqual(["x"]);
});

test("a change that a newer one replaced is still known, so that it isn't proposed again", () => {
    const first = { ...edit("2.1 Surfaces", "30 seats", "40 seats"), id: "first" };
    proposeEdits(editor, [first]);
    proposeEdits(editor, [{ ...first, id: "second", after: "50 seats" }]);
    const { edits, seen } = reviewOf(editor.state);
    expect(edits.map(({ id }) => id)).toEqual(["second"]);
    expect(seen).toEqual(["first", "second"]);
});

test("another's edits in a table stay in their cells", () => {
    const before =
        "## Dates\n\n| Phase | Start | End |\n| --- | --- | --- |\n| Design | March | June |\n| Works | July | May |\n";
    for (const [from, to] of [
        ["| Design | March | June |", "| Design phase | March | 30 June |"],
        ["| Phase | Start | End |", "| Phase | Begins | Ends |"],
        ["| Design | March | June |", "| | March 2027 | **June** |"],
        ["| Works | July | May |\n", "| Works | July | May |\n| Tests | June | July |\n"],
        ["| Design | March | June |\n| Works | July | May |", "| Works | August | May |"],
    ] as const) {
        open(before);
        const after = before.replace(from, to);
        showText(editor, after);
        const shown = editor.state.doc.child(1);
        open(after);
        expect(shown.toString()).toBe(editor.state.doc.child(1).toString());
    }
});

test("an issue and a change in a cell stay there while the table changes around them", () => {
    setIssues(editor, [issue("2.1 Surfaces", "30 seats")]);
    proposeEdits(editor, [edit("2.1 Surfaces", "Triage", "Sorting")]);
    caret("Waiting room");
    editor.commands.focus();
    moveRows(editor, -1);
    moveRows(editor, 1);
    const [open] = reviewOf(editor.state).open;
    expect(editor.state.doc.textBetween(open!.from, open!.to)).toBe("30 seats");
    const [change] = reviewOf(editor.state).changes;
    expect(editor.state.doc.textBetween(change!.from, change!.to)).toContain("Triage");
    acceptChanges(editor, [change!]);
    expect(markdown()).toContain("| Sorting |");
});

test("a change goes along when its block is moved elsewhere, and back with undo", () => {
    proposeEdits(editor, [edit("4. Delivery", "within 14 months", "within 12 months")]);
    const at = blockOf("The contractor delivers");
    putBlocks(editor, blocksFrom(editor.state, at), blockOf("2. Rooms"));
    const words = () => {
        const [change] = reviewOf(editor.state).changes;
        return change && editor.state.doc.textBetween(change.from, change.to);
    };
    expect(words()).toContain("within 14 months");
    editor.commands.undo();
    expect(words()).toContain("within 14 months");
    expect(reviewOf(editor.state).changes[0]!.from).toBe(blockOf("The contractor delivers"));
});

test("an open issue in a folded section can be brought into view", () => {
    setIssues(editor, [issue("2.1 Surfaces", "30 seats")]);
    foldAll(editor, true);
    openIssue(editor, "x");
    const { open } = reviewOf(editor.state);
    const passage = () => editor.view.dom.querySelector("[data-issue=x]")!;
    expect(passage().closest(".folded-away")).not.toBeNull();
    unfoldAt(editor, open[0]!.from);
    expect(passage().closest(".folded-away")).toBeNull();
});
