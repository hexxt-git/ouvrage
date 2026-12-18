import { expect, test } from "vitest";
import { mergeText } from "./merge";

const BASE = "# Title\n\nThe works start in March.\n\n- One\n- Two\n\nThe end.";

test("changes in different places are all kept", () => {
    const mine = BASE.replace("March", "April");
    const theirs = BASE.replace("- Two", "- Two\n- Three").replace("The end.", "");
    expect(mergeText(BASE, mine, theirs)).toBe(
        "# Title\n\nThe works start in April.\n\n- One\n- Two\n- Three\n\n",
    );
});

test("two changes in one paragraph are merged by word", () => {
    const mine = BASE.replace("The works", "All works");
    const theirs = BASE.replace("March", "April 2027");
    expect(mergeText(BASE, mine, theirs)).toContain("All works start in April 2027.");
});

test("an unchanged side takes the other's text, and the same change counts once", () => {
    const changed = BASE.replace("March", "April");
    expect(mergeText(BASE, BASE, changed)).toBe(changed);
    expect(mergeText(BASE, changed, BASE)).toBe(changed);
    expect(mergeText(BASE, changed, changed)).toBe(changed);
});

test("words written in the same spot are both kept, and merging again adds nothing", () => {
    const mine = BASE.replace("March", "May");
    const theirs = BASE.replace("March", "June");
    const merged = mergeText(BASE, mine, theirs);
    expect(merged).toContain("start in May June.");
    expect(mergeText(theirs, merged, merged)).toBe(merged);
    expect(mergeText(BASE, "", BASE)).toBe("");
});
