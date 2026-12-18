import { test } from "node:test";
import assert from "node:assert/strict";
import { sampleInterview } from "../dist/sample-interview.js";

const SALIMA = { name: "Salima", email: "salima@example.com" };
const project = { id: "p", name: "Trucks", client: "Sahara Group", brief: "", people: [SALIMA] };
const at = (answered, locale = "en") => sampleInterview(project, locale, answered);
const idsOf = (interview) => interview.read().steps.map(({ question }) => question.id);

test("the kind and the needs come after three answers, the draft after eight", () => {
    const early = at(2).read();
    assert.deepEqual([early.kind, early.title, early.needs.length, early.draft], [null, null, 0, null]);
    const typed = at(3).read();
    assert.equal(typed.kind, "cdc");
    assert.ok(typed.needs.length > 5);
    assert.equal(at(7).read().draft, null);
    assert.ok(at(8).read().draft.length > 5);
});

test("leasing asks other questions than buying, and drops the answers that no longer apply", () => {
    const interview = at(99);
    const bought = idsOf(interview);
    assert.ok(bought.includes("payment") && !bought.includes("term"));
    assert.equal(interview.read().question, null);

    interview.answer("way", { text: "Lease", value: { picked: ["lease"], other: "" } });
    assert.ok(!idsOf(interview).includes("payment"));
    assert.equal(interview.read().question.id, "term");

    interview.answer("way", { text: "Buy", value: { picked: ["buy"], other: "" } });
    assert.deepEqual(idsOf(interview), bought, "changing back brings the answers back");
});

test("only tankers are asked what they carry", () => {
    const interview = at(5);
    assert.equal(interview.read().question.id, "carry");
    interview.answer("fleet", { text: "10 Tipper trucks", value: [{ name: "Tipper trucks", count: 10 }] });
    assert.notEqual(interview.read().question.id, "carry");
});

test("a colleague answers after the person has gone on", () => {
    const interview = at(5);
    interview.assign("carry", [SALIMA, { name: "Karim", email: "karim@example.com" }]);
    const sent = () => interview.read().steps.find(({ question }) => question.id === "carry");
    assert.deepEqual([sent().status, sent().answer], ["assigned", null]);
    while (sent().status === "assigned") interview.skip(interview.read().question.id);
    assert.equal(sent().status, "answered");
    assert.deepEqual(sent().assignees, [SALIMA]);
    assert.ok(sent().answer.text);
});

test("a file answers what it can and is named on those answers", () => {
    const interview = at(0);
    interview.attach([{ name: "fleet.xlsx", size: 10 }]);
    const read = interview.read().steps;
    assert.ok(read.length > 0);
    assert.ok(read.every(({ source }) => source === "fleet.xlsx"));
    assert.equal(interview.read().question.id, "way");
});

test("the language follows the reader until the first answer", () => {
    const interview = at(0);
    interview.speak("fr");
    assert.equal(interview.read().question.prompt, "De quoi avez-vous besoin ?");
    interview.answer("need", { text: "500 camions", value: "500 camions" });
    interview.speak("en");
    assert.equal(interview.read().locale, "fr");
});

test("what is typed is kept apart from the answers, and all of it survives being stored", () => {
    const first = at(2);
    first.keep("choose", { value: { picked: ["open"], other: "" }, source: null }, null);
    first.keep("need", { value: "9 trucks", source: "a.md" }, { text: "9 trucks", value: "9 trucks" });
    const stored = JSON.parse(JSON.stringify(first.state()));
    const again = sampleInterview(project, "fr", 0, stored).read();
    assert.deepEqual(again, first.read());
    assert.deepEqual(Object.keys(again.typed), ["choose"]);
    assert.deepEqual([again.steps[0].answer.text, again.steps[0].source], ["9 trucks", "a.md"]);
    first.answer("choose", { text: "Open", value: { picked: ["open"], other: "" } });
    assert.deepEqual(first.read().typed, {});
});

test("starting over leaves nothing open", () => {
    const interview = at(6);
    assert.equal(interview.open().answers, 6);
    interview.restart();
    assert.equal(interview.open(), null);
    assert.equal(interview.read().question.id, "need");
});
