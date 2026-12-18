import assert from "node:assert/strict";
import { test } from "node:test";
import { NEW_PASSWORD_PATTERN, newPasswordSchema, passwordProblems } from "../dist/index.js";

test("a new password needs length, a capital, a digit and a symbol", () => {
    assert.deepEqual(passwordProblems(""), ["length", "uppercase", "digit", "symbol"]);
    assert.deepEqual(passwordProblems("correct horse"), ["uppercase", "digit", "symbol"]);
    assert.deepEqual(passwordProblems("Élan-2026"), []);
});

test("the input pattern and the schema agree with the rules", () => {
    const pattern = new RegExp(`^(?:${NEW_PASSWORD_PATTERN})$`, "v");
    for (const password of ["", "Ab1!", "correct horse", "CORRECT1", "Correct1 ", "Correct1!", "Élan-2026"]) {
        const strong = !passwordProblems(password).length;
        assert.equal(pattern.test(password), strong, password);
        assert.equal(newPasswordSchema.safeParse(password).success, strong, password);
    }
});
