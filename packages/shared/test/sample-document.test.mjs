import { test } from "node:test";
import assert from "node:assert/strict";
import { sampleDocument, sampleDocumentStore } from "../dist/sample-document.js";

const id = "kora-oran";
const by = { name: "Amina Haddad", email: "amina@example.com" };

test("every issue and every proposed edit quotes text that stands in the document", () => {
    const { markdown, issues } = sampleDocument();
    for (const { quote } of issues) assert.ok(!quote || markdown.includes(quote), quote);
    const store = sampleDocumentStore();
    const scripted = [
        "Give every deadline a date",
        "Write the penalties in full",
        "List the documents the bidder must supply",
    ];
    for (const text of scripted) {
        const { edits } = store.ask({ id, text, quote: null, section: null });
        assert.ok(edits.length, text);
        for (const { before } of edits) assert.ok(!before || markdown.includes(before), before);
    }
});

test("restoring a version keeps the text it replaces", () => {
    const store = sampleDocumentStore();
    const { versions, markdown } = store.get(id);
    const older = versions.at(-1);
    const restored = store.restore(id, older.id, by);
    assert.equal(restored.markdown, older.markdown);
    assert.equal(restored.versions[0].markdown, markdown);
    assert.deepEqual(restored.versions[0].people, [by]);
    assert.equal(store.restore(id, "lost", by), undefined);
});

test("settled edits and dismissed issues are remembered", () => {
    const store = sampleDocumentStore();
    const { edits } = store.ask({ id, text: "Give every deadline a date", quote: null, section: null });
    store.settleEdits(id, [edits[0].id], "accepted");
    store.dismissIssue(id, "i5", true);
    const document = store.get(id);
    assert.deepEqual(
        document.messages.at(-1).edits.map(({ state }) => state),
        ["accepted", ...edits.slice(1).map(() => "pending")],
    );
    assert.equal(document.issues.find((issue) => issue.id === "i5").dismissed, true);
    assert.ok(!document.issues.some((issue) => issue.id === "i1"), "its change was accepted");
});
