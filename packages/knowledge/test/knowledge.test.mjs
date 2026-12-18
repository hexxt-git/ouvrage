import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { DOCUMENT_KINDS, KNOWLEDGE_AREAS, KNOWLEDGE_CONFIDENCE } from "@ouvrage/shared";
import { entries, entry, index, search, searchEntries } from "../dist/index.js";

test("every entry is whole, in both languages", () => {
    const [fr, en] = ["fr", "en"].map((locale) => entries(locale).map(({ id }) => id));
    assert.deepEqual(fr, en);
    const files = KNOWLEDGE_AREAS.flatMap((area) => {
        const folder = new URL(`../entries/${area}/`, import.meta.url);
        return readdirSync(folder).filter((name) => !name.startsWith("."));
    });
    assert.equal(files.length, fr.length * 2, "a file isn't named like an entry");
    for (const locale of ["fr", "en"])
        for (const id of fr) {
            const { title, summary, topics, kinds, checked, confidence, sources, markdown } = entry(
                locale,
                id,
            );
            const where = `${id}.${locale}`;
            assert.ok(title && summary && markdown.length > 400, where);
            assert.ok(topics.length >= 3 && topics.every((topic) => typeof topic === "string"), where);
            assert.ok(
                kinds.every((kind) => DOCUMENT_KINDS.includes(kind)),
                where,
            );
            assert.ok(KNOWLEDGE_CONFIDENCE.includes(confidence), where);
            assert.match(checked, /^\d{4}-\d{2}-\d{2}$/, where);
            assert.ok(
                sources.length && sources.every(({ title, url }) => title && /^https?:\/\//.test(url)),
                where,
            );
        }
});

test("the right part comes first, whatever the accents and the plural", () => {
    const texts = [
        {
            href: "a",
            title: "Garanties",
            markdown: "## Caution de soumission\n\nElle est rendue.\n\n## Retenue\n\nCinq pour cent.",
        },
        { href: "b", title: "Délais", markdown: "Les pénalités de retard se calculent par jour." },
    ];
    const first = (query) => search(index(texts), query)[0];
    assert.equal(first("penalite retard").of.href, "b");
    assert.equal(first("cautions de soumissions").section, "Caution de soumission");
    assert.equal(first("blockchain"), undefined);
});

test("a built-in entry is found by what people would type", () => {
    assert.ok(searchEntries("fr", "cahier des charges marché public").length);
    assert.ok(searchEntries("en", "personal data protection").length);
});
