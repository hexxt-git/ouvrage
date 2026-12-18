import { Editor } from "@tiptap/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { sampleDocument, sampleDocumentStore } from "@ouvrage/shared/sample-document";
import { editorExtensions } from "./extensions";
import {
    acceptChanges,
    acceptIssue,
    openIssue,
    proposeEdits,
    rejectChanges,
    reviewOf,
    setIssues,
    stepIssue,
} from "./review";

let editor: Editor;
const open = () => reviewOf(editor.state).open.map(({ id }) => id);
const review = () => reviewOf(editor.state);
const textOf = (id: string) => {
    const { from, to } = review().open.find((issue) => issue.id === id)!;
    return editor.state.doc.textBetween(from, to);
};
const positionOf = (text: string) => {
    let found = -1;
    editor.state.doc.descendants((node, position) => {
        const at = node.isText ? node.text!.indexOf(text) : -1;
        if (found < 0 && at >= 0) found = position + at;
    });
    return found;
};

beforeEach(() => {
    editor = new Editor({
        extensions: editorExtensions,
        content: sampleDocument().markdown,
        contentType: "markdown",
    });
    setIssues(editor, sampleDocument().issues);
});
afterEach(() => editor.destroy());

test("a document comes back from the editor as it went in", () => {
    const squeeze = (markdown: string) =>
        markdown
            .replace(/[ \t]+/g, " ")
            .replace(/-{3,}/g, "---")
            .replace(/\n{3,}/g, "\n\n")
            .trim();
    expect(squeeze(editor.getMarkdown())).toBe(squeeze(sampleDocument().markdown));
});

test("issues stand in the order of the text, each on its own passage", () => {
    expect(open()).toEqual(["i1", "i2", "i3", "i6", "i4", "i5"]);
    expect(textOf("i1")).toBe("Backup generators start quickly and cover all critical areas.");
    expect(textOf("i6")).toBe("7. Acceptance");
    // The same sentence also stands in "2. Scope", far above.
    expect(review().open.at(-1)!.from).toBeGreaterThan(positionOf("9. Confidentiality"));
});

test("an issue follows its passage through edits, and goes with it", () => {
    editor.commands.insertContentAt(1, "The ");
    editor.commands.insertContentAt(positionOf("quickly"), "very ");
    expect(textOf("i1")).toBe("Backup generators start very quickly and cover all critical areas.");
    const { from, to } = review().open.find(({ id }) => id === "i1")!;
    editor.commands.deleteRange({ from, to });
    expect(open()).not.toContain("i1");
    editor.commands.undo();
    expect(open()).toContain("i1");
});

test("accepting puts the fix in the text, opens the next issue, and can be undone", () => {
    openIssue(editor, "i1");
    acceptIssue(editor, "i1");
    expect(editor.getText()).toContain("start within 10 seconds");
    expect(review().active).toBe("i2");
    editor.commands.undo();
    expect(editor.getText()).toContain("start quickly");
    expect(open()).toContain("i1");
});

test("a repetition is taken out without a trace, and something missing is added to its section", () => {
    acceptIssue(editor, "i5");
    expect(editor.getMarkdown()).toMatch(/received during the contract\.\s*$/);
    expect(editor.getMarkdown()).toContain("by the contractor. The contractor must work with experienced");
    acceptIssue(editor, "i6");
    expect(editor.getMarkdown()).toMatch(
        /twelve months later\.\n\nThe contractor remains liable[^\n]+\n\n## 8/,
    );
    expect(open()).not.toContain("i6");
});

test("stepping goes round all the issues, both ways", () => {
    const seen = review().open.map(() => {
        stepIssue(editor, 1);
        return review().active;
    });
    expect(seen).toEqual(open());
    stepIssue(editor, 1);
    expect(review().active).toBe("i1");
    stepIssue(editor, -1);
    expect(review().active).toBe("i5");
});

test("issues that arrive leave the caret, the undo history and the open issue alone", () => {
    editor.commands.insertContentAt(1, "The ");
    editor.commands.setTextSelection(positionOf("quickly"));
    const caret = editor.state.selection.from;
    openIssue(editor, "i1");
    const { issues } = sampleDocument();
    setIssues(editor, [
        ...issues.filter(({ id }) => id !== "i1"),
        {
            ...issues[0]!,
            id: "new",
            quote: "The contractor visits the site before bidding",
            section: "3. Site and existing conditions",
        },
    ]);
    expect(open()).toContain("new");
    expect(review().active).toBe("i1");
    expect(review().preview).not.toBeNull();
    expect(editor.state.selection.from).toBe(caret);
    openIssue(editor, null);
    expect(open()).not.toContain("i1");
    editor.commands.undo();
    expect(editor.getText().startsWith("Oran")).toBe(true);
});

test("an issue found again about new words moves to them", () => {
    const { issues } = sampleDocument();
    setIssues(
        editor,
        issues.map((issue) =>
            issue.id === "i1" ? { ...issue, quote: "Backup generators start quickly" } : issue,
        ),
    );
    expect(textOf("i1")).toBe("Backup generators start quickly");
});

test("a missing list is settled once it is added", () => {
    const [issue] = sampleDocument().issues.filter(({ id }) => id === "i6");
    setIssues(editor, [{ ...issue!, suggestion: "The contractor gives:\n\n- **plans**\n- keys" }]);
    expect(open()).toEqual(["i6"]);
    acceptIssue(editor, "i6");
    expect(open()).toEqual([]);
});

const ask = (text: string) =>
    sampleDocumentStore().ask({ id: "kora-oran", text, quote: null, section: null, locale: "en" })!.edits;

test("proposed edits wait as one change per line, and leave the text alone until accepted", () => {
    const before = editor.getMarkdown();
    proposeEdits(editor, ask("Give every deadline a date"));
    expect(review().changes).toHaveLength(3);
    expect(editor.getMarkdown()).toBe(before);
    // The issues they settle wait with them.
    expect(open()).toEqual(["i6", "i4", "i5"]);

    const [energy, schedule] = review().changes;
    expect(energy!.parts.filter(({ type }) => type === "removed").map(({ text }) => text)).toEqual([
        "quickly",
    ]);
    rejectChanges(editor, [energy!]);
    expect(open()).toContain("i1");
    acceptChanges(editor, [schedule!]);
    expect(editor.getText()).toContain(
        "by 1 September 2029, and the hospital opens to patients on 1 December 2029. Both dates are binding.",
    );
    expect(review().changes).toHaveLength(1);
});

test("accepting every change is one step to undo", () => {
    const before = editor.getMarkdown();
    proposeEdits(editor, [
        ...ask("Give every deadline a date"),
        ...ask("List the documents the bidder must supply"),
    ]);
    acceptChanges(editor, review().changes);
    expect(review().changes).toHaveLength(0);
    expect(editor.getMarkdown()).toContain("- A declaration of candidacy");
    expect(editor.getMarkdown()).toContain("Both dates are binding.");
    editor.commands.undo();
    expect(editor.getMarkdown()).toBe(before);
});

test("a change whose passage is deleted goes with it", () => {
    proposeEdits(editor, ask("Write the penalties in full"));
    const [change] = review().changes;
    editor.commands.deleteRange({ from: change!.from, to: change!.to });
    expect(review().changes).toEqual([]);
});
