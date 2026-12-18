import { expect, test } from "vitest";
import { diffLines, diffWords, similarity, type DiffPart } from "./diff";

const join = (parts: DiffPart[], ...types: DiffPart["type"][]) =>
    parts
        .filter(({ type }) => types.includes(type))
        .map(({ text }) => text)
        .join("");
const changes = (parts: DiffPart[]) => parts.filter(({ type }) => type !== "same");

test("only the words that changed are marked", () => {
    expect(diffWords("The price is firm for one year.", "The price is firm for two years.")).toEqual([
        { type: "same", text: "The price is firm for " },
        { type: "removed", text: "one year" },
        { type: "added", text: "two years" },
        { type: "same", text: "." },
    ]);
});

test("either side can be read back from the parts", () => {
    const pairs = [
        [
            "Backup generators start quickly and cover all critical areas.",
            "Backup generators start within 10 seconds and cover operating theatres, intensive care and emergency for at least 72 hours.",
        ],
        ["L'entreprise remet 31 000 m² de bâtiments.", "L'entreprise livre 28 500 m² de bâtiments neufs."],
        ["Paid within 45 days.", "Paid within 45 days. An advance of 15% is paid."],
        ["", "New."],
        ["Gone.", ""],
        ["Completely different words here", "Nothing shared at all between them"],
    ] as const;
    for (const [before, after] of pairs) {
        const parts = diffWords(before, after);
        expect(join(parts, "same", "removed")).toBe(before);
        expect(join(parts, "same", "added")).toBe(after);
    }
});

test("a word left alone between two changes joins them", () => {
    const parts = diffWords(
        "Works on site must start in early spring of that year.",
        "Works on site must finish in late autumn of that year.",
    );
    expect(changes(parts)).toEqual([
        { type: "removed", text: "start in early spring" },
        { type: "added", text: "finish in late autumn" },
    ]);
});

test("passages with nothing in common are replaced whole", () => {
    expect(diffWords("The price is firm.", "Bidders visit every site twice.")).toEqual([
        { type: "removed", text: "The price is firm." },
        { type: "added", text: "Bidders visit every site twice." },
    ]);
});

test("figures and hyphenated words are compared whole", () => {
    const parts = diffWords("A 240-bed hospital of 31,000 m²", "A 200-bed hospital of 28,500 m²");
    expect(join(changes(parts), "removed")).toContain("31,000");
    expect(join(changes(parts), "added")).toContain("28,500");
});

test("equal texts have no change, and empty ones no part", () => {
    expect(changes(diffWords("Same.", "Same."))).toEqual([]);
    expect(diffWords("", "")).toEqual([]);
    expect(similarity("Same words", "same words")).toBeCloseTo(0.5);
});

test("lines pair up when one is a rewrite of the other", () => {
    const line = (text: string, kind = "paragraph") => ({ text, kind });
    const rows = diffLines(
        [line("Purpose", "heading"), line("The price is firm."), line("It is paid monthly by transfer.")],
        [
            line("Purpose", "heading"),
            line("It is paid every quarter by transfer."),
            line("Bidders visit the site."),
        ],
        (a, b) => a.kind === b.kind,
    );
    expect(rows.map(({ type }) => type)).toEqual(["same", "removed", "changed", "added"]);
});

test("a line never pairs with one of another kind", () => {
    const rows = diffLines(
        [{ text: "Scope of works", kind: "heading" }],
        [{ text: "Scope of works", kind: "paragraph" }],
        (a, b) => a.kind === b.kind,
    );
    expect(rows.map(({ type }) => type)).toEqual(["removed", "added"]);
});
