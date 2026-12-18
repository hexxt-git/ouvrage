import { test } from "node:test";
import assert from "node:assert/strict";
import { createDocumentInput, DOCUMENT_TITLE_MAX } from "../dist/index.js";

test("a title is trimmed and must not be blank", () => {
    assert.equal(createDocumentInput.parse({ title: "  Checkout PRD ", kind: "prd" }).title, "Checkout PRD");
    assert.equal(createDocumentInput.safeParse({ title: "   ", kind: "prd" }).success, false);
});

test("a title has a maximum length and the kind is one of the known ones", () => {
    const long = "x".repeat(DOCUMENT_TITLE_MAX + 1);
    assert.equal(createDocumentInput.safeParse({ title: long, kind: "prd" }).success, false);
    assert.equal(createDocumentInput.safeParse({ title: "Doc", kind: "memo" }).success, false);
});
