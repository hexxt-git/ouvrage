import { test } from "node:test";
import assert from "node:assert/strict";
import { assistPrompt } from "../dist/assist.js";
import { plain } from "../dist/sections.js";
import { proposeEditTool } from "../dist/tools/propose-edit.js";
import { background } from "./helpers.mjs";

const MARKDOWN = `# Supply of trucks

## 1. Purpose

We need **500 trucks** from [the port](https://example.com).

## 2. Price

### 2.1 Budget

- Pay *within* 30 days

| Step | Share |
| --- | --- |
| Advance | 15% |`;

const propose = (edits, params) =>
    proposeEditTool(MARKDOWN, edits).execute("call-1", params, undefined, undefined, undefined);

test("an edit is taken when its passage stands in its section, whatever marks it carries", async () => {
    const edits = [];
    await propose(edits, {
        section: "## 1. Purpose",
        before: "**500 trucks** from the port",
        after: "400 trucks",
    });
    await propose(edits, { section: "2.1 Budget", before: "within 30 days", after: "within 45 days" });
    await propose(edits, { section: "2. Price", before: "15%", after: "20%" });
    await propose(edits, { section: "2. Price", before: "", after: "- A **new** line" });
    assert.deepEqual(edits, [
        { section: "1. Purpose", before: "500 trucks from the port", after: "400 trucks" },
        { section: "2.1 Budget", before: "within 30 days", after: "within 45 days" },
        { section: "2. Price", before: "15%", after: "20%" },
        { section: "2. Price", before: "", after: "- A **new** line" },
    ]);
});

test("the model is told when an edit can't be placed", async () => {
    const edits = [];
    const refused = (params, message) => assert.rejects(propose(edits, params), message);
    await refused({ section: "9. Lost", before: "x", after: "y" }, /The headings are: .*1\. Purpose/);
    await refused({ section: "1. Purpose", before: "within 30 days", after: "y" }, /word for word/);
    await refused({ section: "1. Purpose", before: "500 trucks", after: "500 trucks" }, /changes nothing/);
    await refused(
        { section: "1. Purpose", before: "", after: "## 2. Parties\n\nx" },
        /a section 2 already.*under "2\.1 Budget"/,
    );
    assert.deepEqual(edits, []);
});

test("plain text keeps marks that aren't Markdown", () => {
    assert.equal(plain("- [x] 2 * 3 = 6 and snake_case"), "2 * 3 = 6 and snake_case");
    assert.equal(plain("### 4.1 _Energy_"), "4.1 Energy");
});

test("the prompt carries the passage, the history and the lock", () => {
    const text = assistPrompt({
        ...background(),
        title: "Trucks",
        kind: "cdc",
        markdown: MARKDOWN,
        history: [{ from: "person", text: "Hello" }],
        request: "Shorten it",
        quote: "500 trucks",
        section: "1. Purpose",
        locked: true,
    });
    for (const part of [
        /cahier des charges/,
        /Person: Hello/,
        /passage of "1\. Purpose"/,
        /answer only/,
        /Shorten it$/,
    ])
        assert.match(text, part);
});
