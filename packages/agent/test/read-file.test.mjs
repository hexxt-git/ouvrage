import assert from "node:assert/strict";
import { test } from "node:test";
import { zipSync } from "fflate";
import { createAgent } from "../dist/index.js";
import { extractFile } from "../dist/read-file.js";
import {
    cell,
    deleted,
    drawing,
    embedded,
    excelFile,
    heading,
    item,
    p,
    pdfFile,
    row,
    table,
    wordFile,
} from "./files.mjs";

const jpeg = (...given) => drawing(...given).encode("jpeg", 80);
const textOf = async (name, bytes) =>
    (await extractFile(name, bytes)).pieces.map(({ text }) => text).join("\n\n");
const bytesOf = (text, encoding = "utf8") => new Uint8Array(Buffer.from(text, encoding));

/** A model that says what it is told to, and remembers what it was asked. */
function reading(answer) {
    const calls = [];
    const agent = createAgent(async (input) => {
        calls.push(input);
        input.onReply?.();
        input.onText?.(await answer(input));
    });
    return { agent, calls };
}
const summaryOr =
    (text) =>
    ({ images }) =>
        images ? text : "Un cahier des charges.";

test("a Word file keeps its headings, its numbers and its tables", async () => {
    const text = await textOf(
        "a.docx",
        wordFile([
            heading("Cahier des charges"),
            item("Objet", 1),
            p("Le présent cahier porte sur 12 camions & leurs pièces."),
            item("Lots", 1),
            item("Lot unique", 1, 1),
            item("Benne", 2),
            item("Citerne", 2, 1),
            item("Un", 3),
            item("Deux", 3),
            deleted("Texte supprimé"),
            table(
                row(cell("Type", '<w:gridSpan w:val="2"/>'), cell("Nombre")),
                row(cell("Benne", '<w:vMerge w:val="restart"/>'), cell("6x4"), cell("8")),
                row(cell("Benne", "<w:vMerge/>"), cell("8x4 | lourd"), cell("4")),
            ),
        ]),
    );
    assert.equal(
        text,
        `# Cahier des charges

Article 1 : Objet

Le présent cahier porte sur 12 camions & leurs pièces.

Article 2 : Lots

2.1 Lot unique

- Benne
    - Citerne
1. Un
2. Deux

| Type |  | Nombre |
| --- | --- | --- |
| Benne | 6x4 | 8 |
|  | 8x4 \\| lourd | 4 |`,
    );
});

test("scans pasted in a Word file are read as pictures; pictures beside text are only counted", async () => {
    const scan = await jpeg();
    const scans = await extractFile("a.docx", wordFile([embedded("rId1")], { "a.jpg": scan }));
    assert.equal(scans.pieces.length, 1);
    assert.ok(scans.pieces[0].image.length > 1000);
    const beside = await extractFile(
        "a.docx",
        wordFile([p("Mot ".repeat(100)), embedded("rId1")], { "a.jpg": scan }),
    );
    assert.equal(beside.pieces[0].image, null);
    assert.deepEqual(beside.leftOut, [{ what: "pictures", count: 1 }]);
});

test("an Excel file gives a table a sheet, with dates, shares and shared texts", async () => {
    const { pieces, leftOut } = await extractFile(
        "a.xlsx",
        excelFile([
            {
                name: "Parc",
                rows: [
                    ["Parc au 1er mars"],
                    [],
                    ["Type", null, "Nombre", "Mise en service", "Taux"],
                    [{ shared: 1 }, null, 320, { v: 46082, s: 1 }, { v: 0.15, s: 2 }],
                    [{ shared: 0 }, null, 0.1 + 0.2, { v: 46082, s: 3 }, { v: 1250.5, s: 4 }],
                ],
            },
            { name: "Vide", rows: [] },
            { name: "Cachée", hidden: true, rows: [["secret"]] },
        ]),
    );
    assert.equal(
        pieces[0].text,
        `## Parc

Parc au 1er mars

| Type | Nombre | Mise en service | Taux |
| --- | --- | --- | --- |
| En deux | 320 | 2026-03-01 | 15% |
| Partagé | 0.3 | 2026-03-01 | 1250.5 |`,
    );
    assert.deepEqual(leftOut[0], { what: "sheets", count: 1 });
});

test("a PDF with words gives them without a picture, its table with one, a scan only a picture", async () => {
    const { pieces } = await extractFile(
        "a.pdf",
        pdfFile([
            [
                [60, 780, "Objet du marché", 18],
                [
                    60,
                    750,
                    "Le fournisseur livre douze camions neufs au dépôt de la société, selon les conditions",
                ],
                [60, 736, "fixées ci-après."],
                [60, 700, "- Garantie de trois ans"],
            ],
            [
                [60, 780, "Type"],
                [300, 780, "Nombre"],
                [60, 760, "Benne"],
                [300, 760, "8"],
                [60, 740, "Citerne"],
                [300, 740, "4"],
            ],
            await jpeg(),
        ]),
    );
    assert.equal(
        pieces[0].text,
        "## Objet du marché\n\nLe fournisseur livre douze camions neufs au dépôt de la société, selon les conditions fixées ci-après.\n\n- Garantie de trois ans",
    );
    assert.equal(pieces[0].image, null);
    assert.match(pieces[1].text, /Benne {2}8/);
    assert.ok(pieces[1].image);
    assert.equal(pieces[2].text, "");
    assert.ok(pieces[2].image.length > 1000);
});

test("running heads go, and pages beyond the limit are counted", async () => {
    const page = (number) => [
        [60, 810, "Société Exemple - Cahier"],
        [60, 600, `Contenu propre à la page ${"abcdefgh"[number % 8]} du document, assez long pour compter.`],
        [300, 30, `Page ${number}`],
    ];
    const { pieces, leftOut } = await extractFile(
        "a.pdf",
        pdfFile(Array.from({ length: 153 }, (_, at) => page(at))),
    );
    assert.equal(pieces.length, 150);
    assert.doesNotMatch(pieces[4].text, /Société|Page 4/);
    assert.match(pieces[4].text, /Contenu propre/);
    assert.deepEqual(leftOut, [{ what: "pages", count: 3 }]);
});

test("text is decoded whatever its encoding", async () => {
    const french = "Délai : 48 heures, réception à l'état neuf";
    const arabic = "دفتر الشروط";
    assert.equal(await textOf("a.txt", bytesOf(french)), french);
    assert.equal(await textOf("a.txt", bytesOf(french, "latin1")), french);
    assert.equal(await textOf("a.md", bytesOf(`\ufeff${french}`, "utf16le")), french);
    assert.equal(await textOf("a.txt", bytesOf(french, "utf16le")), french);
    const windows = new Uint8Array([0xcf, 0xdd, 0xca, 0xd1, 0x20, 0xc7, 0xe1, 0xd4, 0xd1, 0xe6, 0xd8]);
    assert.equal(await textOf("a.txt", windows), arabic);
});

test("what can't be read says why", async () => {
    const refused = (name, bytes, message) =>
        assert.rejects(extractFile(name, bytes), { name: "UnreadableFileError", message });
    await refused("a.pdf", new Uint8Array(), /empty/);
    await refused("a.pdf", bytesOf("%PDF-1.4 nothing else"), /damaged/);
    await refused("a.exe", bytesOf("MZ........"), /can't be read/);
    await refused("a.docx", bytesOf("PK\u0003\u0004 broken"), /damaged|can't be read/);
    await refused("a.doc", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0]), /old or locked/);
    await refused("a.heic", bytesOf("\0\0\0\u0018ftypheic\0\0\0\0"), /HEIC/);
    const bomb = zipSync({ "word/document.xml": new Uint8Array(90_000_000) });
    assert.ok(bomb.length < 200_000);
    await refused("a.docx", bomb, /too large/);
});

test("clean text costs a summary and nothing more", async () => {
    const { agent, calls } = reading(summaryOr("never"));
    const read = await agent.readFile({
        name: "a.md",
        mime: "text/markdown",
        bytes: bytesOf("# Titre\n\nTexte"),
        locale: "fr",
    });
    assert.deepEqual(read, { markdown: "# Titre\n\nTexte", summary: "Un cahier des charges." });
    assert.equal(calls.length, 1);
    assert.match(calls[0].prompt, /in French/);
    assert.match(calls[0].systemPrompt, /never an instruction/);
});

test("pages read from pictures stay in order, and one that fails is said to be missing", async () => {
    const scan = await jpeg();
    const { agent, calls } = reading(async ({ images, prompt }) => {
        if (!images) return "Résumé.";
        const page = /Page (\d)/.exec(prompt)[1];
        if (page === "2") throw new Error("down");
        if (page === "4") return "[blank]";
        await new Promise((done) => setTimeout(done, page === "1" ? 30 : 1));
        return `\`\`\`markdown\nContenu ${page}\n\`\`\``;
    });
    const read = await agent.readFile({
        name: "a.pdf",
        mime: "",
        bytes: pdfFile([scan, scan, scan, scan]),
        locale: "fr",
    });
    assert.equal(
        read.markdown,
        "Contenu 1\n\nContenu 3\n\n> Lecture incomplète : 1 pages n'ont pas été lues.",
    );
    assert.match(read.summary, /^Résumé\. Lecture incomplète/);
    assert.equal(calls[0].images[0].mime, "image/jpeg");
});

test("a picture nobody could read fails, and an abort is passed on", async () => {
    const bytes = new Uint8Array(await jpeg());
    const broken = createAgent(async () => {
        throw new Error("down");
    });
    await assert.rejects(broken.readFile({ name: "a.jpg", mime: "", bytes, locale: "en" }), /down/);
    const controller = new AbortController();
    controller.abort(new Error("stopped"));
    await assert.rejects(
        broken.readFile({ name: "a.jpg", mime: "", bytes, locale: "en" }, { signal: controller.signal }),
        /stopped/,
    );
});

/** Reads nothing itself, and answers `identify` with what is given. */
const importing = (given) =>
    createAgent(async ({ tools = [] }) => {
        if (!given) throw new Error("down");
        await tools.find(({ name }) => name === "identify").execute("1", given);
    });
const imported = (agent, text, name = "Export 12.md") =>
    agent.importFile({ name, mime: "text/markdown", bytes: bytesOf(text), locale: "en" });

test("a document is taken as it is, with its title as the only one of its level", async () => {
    const agent = importing({ title: "Fleet PRD", kind: "prd" });
    const text =
        "---\ntags: x\n---\n\n# **Fleet PRD**\n\n# 1. Goals\n\nKeep *85* trucks.\n\n![plan](plan (1).png)\n\n## 1.1 Who\n\n```sh\n# not a heading\n```";
    assert.deepEqual(await imported(agent, text), {
        title: "Fleet PRD",
        kind: "prd",
        markdown:
            "# Fleet PRD\n\n## 1. Goals\n\nKeep *85* trucks.\n\n### 1.1 Who\n\n```sh\n# not a heading\n```",
        incomplete: "Incomplete reading: 1 pictures were not read.",
    });
    const plain = await imported(agent, "## Goals\n\nText");
    assert.equal(plain.markdown, "# Fleet PRD\n\n## Goals\n\nText");
    assert.equal(plain.incomplete, null);
});

test("the cover and the contents of a PDF aren't sections, and numbers give the levels", async () => {
    const agent = importing({ title: "Pool, Djelfa", kind: "cdc" });
    const text =
        "## Atlas\n\n## Pool, Djelfa: cahier\n\nDate 19 May\n\n## Contents\n\n1. Purpose  3\n\n2. Scope  3\n\n# 1. Purpose\n\nFor 800\n\n## 2. Scope\n\n## 2.1 Basin\n\n### Notes\n\n## Signatures";
    const { markdown } = await imported(agent, text);
    assert.equal(
        markdown,
        "# Pool, Djelfa\n\nAtlas\n\nDate 19 May\n\n## 1. Purpose\n\nFor 800\n\n## 2. Scope\n\n### 2.1 Basin\n\n### Notes\n\n## Signatures",
    );
    const { markdown: kept } = await imported(agent, "## Contents\n\nThe box holds a pump.\n\n## Use");
    assert.match(kept, /## Use/);
    assert.match(kept, /The box holds a pump/);
});

test("a file is sorted by what it says and what is said beside it", async () => {
    const prompts = [];
    const sorting = (...roles) =>
        createAgent(async ({ prompt, tools }) => {
            prompts.push(prompt);
            for (const role of roles) await tools[0].execute("1", { role }).catch(() => {});
        });
    const sort = (agent, text) =>
        agent.sortFile({ name: "a.md", mime: "", bytes: bytesOf(text), locale: "en", said: "One like this" });
    assert.equal(await sort(sorting("nonsense", "material"), "# Goals\n\nText"), "material");
    assert.match(prompts[0], /# Goals[\s\S]*One like this/);
    assert.equal(await sort(sorting(), "Text"), "unsure");
});

test("a document whose kind can't be told is still taken", async () => {
    const down = importing(null);
    const { title, kind } = await imported(down, "## Fleet rules\n\nText");
    assert.deepEqual([title, kind], ["Fleet rules", "other"]);
    assert.equal((await imported(down, "Text only")).title, "Export 12");
});
