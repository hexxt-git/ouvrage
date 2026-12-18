import { test } from "node:test";
import assert from "node:assert/strict";
import { DOCUMENT_TITLE_MAX, documentTitleSchema } from "../dist/index.js";

test("a title is trimmed and must not be blank", () => {
    assert.equal(documentTitleSchema.parse("  Checkout PRD "), "Checkout PRD");
    assert.equal(documentTitleSchema.safeParse("   ").success, false);
});

test("a title has a maximum length", () => {
    assert.equal(documentTitleSchema.safeParse("x".repeat(DOCUMENT_TITLE_MAX + 1)).success, false);
});
