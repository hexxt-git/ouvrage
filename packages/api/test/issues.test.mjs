import { test } from "node:test";
import assert from "node:assert/strict";
import { changedSections, editedSince, languageOf, openIn, requirementsIn, scoreOf } from "../dist/issues.js";

const issue = (patch) => ({
    id: "1",
    category: "ambiguity",
    quote: null,
    section: "2. Scope",
    summary: "",
    explanation: "",
    suggestion: null,
    against: null,
    dismissed: false,
    ...patch,
});
const TEXT = `# Fleet & depot

Trucks **start** [early](https://example.com) every&nbsp;day.

## 1. Purpose

The depot never
closes.

## 2. Scope

- The supplier must work with *experienced* staff.

| Unit | Beds |
| --- | --- |
| Night shift | 30 |

### 2.1 Roads

Roads shall hold 40 t. They are lit.

\`\`\`
# not a heading
\`\`\`

## 3. Secrecy

The supplier must work with experienced staff.
`;
const open = (patch, text = TEXT) => openIn(text, [issue(patch)]).length === 1;

test("an issue is open while its passage is under its heading, whatever Markdown is around it", () => {
    assert.ok(open({ quote: "The supplier must work with experienced staff." }));
    assert.ok(open({ quote: "Night shift" }));
    assert.ok(open({ quote: "The depot never closes.", section: "1. Purpose" }));
    assert.ok(open({ quote: "Trucks start early every day.", section: "Fleet & depot" }));
    assert.ok(
        open({ quote: "Roads shall hold 40 t.", section: "2. Scope" }),
        "a heading holds those under it",
    );
    assert.ok(!open({ quote: "Roads shall hold 40 t.", section: "3. Secrecy" }));
    assert.ok(
        open({ quote: "Roads shall hold 40 t.", section: "Renamed" }),
        "anywhere once its heading is gone",
    );
    assert.ok(!open({ quote: "Night shift", dismissed: true }));
    const cut = TEXT.replace("- The supplier must work with *experienced* staff.", "");
    assert.ok(
        !open({ quote: "The supplier must work with experienced staff." }, cut),
        "the same words stand elsewhere",
    );
});

test("a passage is found in a cell of several lines, and a table's settings are no text", () => {
    const text = `## 2. Scope

<!-- table: widths 120 auto, no header -->
|  |  |
| --- | --- |
| Night shift<br>- 30 beds<br>- **two** nurses | One\\| two |

First line\\
second line
`;
    assert.ok(open({ quote: "two nurses" }, text));
    assert.ok(open({ quote: "Night shift" }, text));
    assert.ok(!open({ quote: "Night shift 30 beds" }, text), "the editor sees two lines");
    assert.ok(open({ quote: "First line second line" }, text));
    assert.ok(!open({ quote: "widths" }, text));
});

test("something absent is open until it is added to its section", () => {
    const suggestion = "The supplier gives:\n\n- a plan\n- a price";
    assert.ok(open({ suggestion }));
    assert.ok(!open({ suggestion, section: "Gone" }));
    assert.ok(!open({ suggestion }, TEXT.replace("### 2.1", `${suggestion}\n\n### 2.1`)));
});

test("the score is the share of written sections without an open issue", () => {
    // The title, 1, 2, 2.1 and 3 have text of their own.
    assert.equal(scoreOf(TEXT, []), 1);
    assert.equal(scoreOf(TEXT, [issue({}), issue({})]), 0.8);
    assert.equal(scoreOf("", []), 1);
});

test("requirements are the sentences that oblige somebody, in both languages", () => {
    assert.equal(requirementsIn(TEXT), 3);
    assert.equal(
        requirementsIn("Le titulaire doit livrer. Il devra former. C'est droit.\n\n- REQ-12 Export"),
        3,
    );
    assert.equal(languageOf("Le titulaire livre les camions dans le dépôt."), "fr");
    assert.equal(languageOf(TEXT), "en");
});

test("only the sections that changed are read again, unless much did", () => {
    const text =
        "# T\n\nIntro.\n\n## 1. A\n\nOne.\n\n## 2. B\n\nTwo.\n\n## 3. C\n\nThree.\n\n## 4. D\n\nFour.\n";
    const changed = (now) => changedSections(text, now)?.map(({ heading }) => heading) ?? null;
    assert.deepEqual(changed(text.replace("Two.", "Deux.")), ["2. B"]);
    assert.deepEqual(changed(text.replace("Two.", "Two.\n\n### 2.1 New\n\nMore.")), ["2.1 New"]);
    assert.equal(changedSections(null, text), null, "never read");
    assert.deepEqual(changed(text.replace("2. B", "2. Bee")), ["2. Bee", "2. B"]);
    assert.deepEqual(editedSince(text, text.replace("Two.", "Deux.")), [
        { heading: "2. B", before: "Two.\n", now: "Deux.\n" },
    ]);
    assert.equal(
        changedSections(text, text.replace(/One|Two|Three|Four/g, "Other")),
        null,
        "most of it changed",
    );
});
