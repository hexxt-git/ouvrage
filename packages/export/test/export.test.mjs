import { test } from "node:test";
import assert from "node:assert/strict";
import { crc32, deflateSync, inflateSync } from "node:zlib";
import { strFromU8, unzipSync } from "fflate";
import { exportDocument } from "../dist/index.js";
import { cellText, headingsOf, plainText, readContent } from "../dist/content.js";
import { headingLabels, HEADING_NUMBERS, lookOf } from "../dist/look.js";
import { paginate } from "../dist/pdf/flow.js";
import { Typesetter } from "../dist/pdf/type.js";
import { fitPicture, readPicture } from "../dist/picture.js";

const MARKDOWN = `# Supply of trucks

## Purpose

We need **500 trucks** &amp; spare parts, from [the port](https://example.com/port?a=1&b=2). Ask [@Sara Example](person:sara%40example.com) or read [#Fleet](document:p1/d1).

### Budget

- [x] Agreed
- [ ] Paid
- Plain
  1. First
  2. Second

3. Third
4. Fourth

| Step | Share | Note |
| --- | --- | --- |
| Advance | 15% |
| Rest | 85% | at \\| delivery | lost |

> Quoted

\`\`\`
if (a < b) {
    stop()
\`\`\`

---

## Delivery

Text \\*not italic\\*.
`;

const INPUT = {
    title: "Supply of trucks",
    kind: "cdc",
    status: "draft",
    version: 2,
    markdown: MARKDOWN,
    locale: "en",
    company: "Example & Sons",
    project: "Fleet",
    client: "Client <One>",
    date: new Date("2026-12-18T23:30:00Z"),
    preset: "procurement",
};

const parts = async (input) => {
    const { bytes } = await exportDocument({ ...INPUT, ...input }, "docx");
    return Object.fromEntries(
        Object.entries(unzipSync(bytes))
            .filter(([name]) => name.endsWith(".xml") || name.endsWith(".rels"))
            .map(([name, data]) => [name, strFromU8(data)]),
    );
};
const words = (xml) => [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map(([, text]) => text).join("|");
const count = (text, pattern) => [...text.matchAll(pattern)].length;

/** The PDF's objects, and what its streams hold once inflated. */
const pdf = async (input) => {
    const { bytes } = await exportDocument({ ...INPUT, ...input }, "pdf");
    const buffer = Buffer.from(bytes);
    const raw = buffer.toString("latin1");
    const streams = [];
    for (let at = raw.indexOf("stream\n"); at >= 0; at = raw.indexOf("stream\n", at + 7)) {
        if (raw.slice(at - 3, at) === "end") continue;
        try {
            streams.push(inflateSync(buffer.subarray(at + 7)).toString("latin1"));
        } catch {}
    }
    return { raw, streams: streams.join("\n"), pages: count(raw, /\/Type \/Page\b(?!s)/g) };
};

test("Markdown is read as the editor means it", () => {
    const { blocks, subtitle, numbered } = readContent(MARKDOWN, INPUT.title);
    assert.equal(subtitle, null);
    assert.equal(numbered, false);
    assert.deepEqual(
        blocks.map((block) => block.type),
        [
            "heading",
            "paragraph",
            "heading",
            "list",
            "list",
            "table",
            "quote",
            "code",
            "rule",
            "heading",
            "paragraph",
        ],
    );
    assert.deepEqual(
        headingsOf(blocks).map(({ level, text }) => [level, plainText(text)]),
        [
            [1, "Purpose"],
            [2, "Budget"],
            [1, "Delivery"],
        ],
    );
    assert.match(plainText(blocks[1].text), /500 trucks & spare parts/);
    assert.equal(plainText(blocks.at(-1).text), "Text *not italic*.");
    assert.deepEqual(
        blocks[3].items.map(({ checked }) => checked),
        [true, false, null],
    );
    assert.equal(blocks[4].start, 3);
});

test("tags are bold text, links keep only addresses a reader may open", () => {
    const { blocks } = readContent(
        "[@A](person:a%40example.com) [k](knowledge:k1) [bad](javascript:alert) [ok](https://example.com)",
        "x",
    );
    const spans = blocks[0].text.filter((span) => span.text.trim());
    assert.deepEqual(spans, [
        { text: "@A", bold: true },
        { text: "k", bold: true },
        { text: "bad" },
        { text: "ok", href: "https://example.com/" },
    ]);
});

test("a table keeps its shape when its rows don't, and lines figures up", () => {
    const table = readContent(MARKDOWN, INPUT.title).blocks.find((block) => block.type === "table");
    assert.deepEqual(
        table.rows.map((row) => row.map(cellText)),
        [
            ["Advance", "15%", ""],
            ["Rest", "85%", "at | delivery"],
        ],
    );
    assert.deepEqual(table.align, ["left", "right", "left"]);
});

test("a first heading that isn't the title is kept under it", () => {
    assert.equal(readContent("# Other words\n\nText", "Title").subtitle, "Other words");
    assert.equal(readContent("# TITLE \n\nText", "Title").subtitle, null);
    assert.equal(readContent("Text", "Title").subtitle, null);
});

test("headings are numbered once", () => {
    for (const heading of ["1. Purpose", "2.1 Scope", "Article 4 — Prix", "IV. Delays", "Annexe B"])
        assert.equal(readContent(`## ${heading}`, "x").numbered, true, heading);
    for (const heading of ["Purpose", "2026 budget", "Civil works", "I agree", "Partie prenante"])
        assert.equal(readContent(`## ${heading}`, "x").numbered, false, heading);
    assert.deepEqual(headingLabels([1, 2, 3, 2, 1, 2], HEADING_NUMBERS.legal), [
        "Article 1 —",
        "1.1",
        "1.1.1",
        "1.2",
        "Article 2 —",
        "2.1",
    ]);
});

test("Word gets real styles, lists, tables and contents", async () => {
    const files = await parts();
    const xml = files["word/document.xml"];
    const text = words(xml);
    assert.equal(count(text, /Supply of trucks/g), 1);
    for (const style of ["Title", "Heading1", "Heading2", "ListParagraph", "Quote", "CodeBlock", "TOC1"])
        assert.ok(xml.includes(`<w:pStyle w:val="${style}"/>`), style);
    assert.match(xml, /TOC [^<]*\\o (?:&quot;|")1-3/);
    assert.ok(xml.includes("<w:tblHeader/>"));
    assert.match(files["word/numbering.xml"], /Article %1 —/);
    assert.match(files["word/numbering.xml"], /<w:start w:val="3"\/>/);
    assert.match(files["word/styles.xml"], /w:styleId="Heading1"[\s\S]*?<w:numPr>/);
    assert.match(files["word/_rels/document.xml.rels"], /https:\/\/example\.com\/port\?a=1&amp;b=2/);
    assert.ok(!JSON.stringify(files).includes("person:"));
    assert.ok(text.includes("@Sara Example"));
    assert.ok(text.includes("Client &lt;One&gt;"));
    assert.ok(text.includes("if (a &lt; b) {"));
    const header = Object.entries(files).find(([name, data]) => /header\d/.test(name) && words(data));
    assert.match(words(header[1]), /Supply of trucks.*Draft/);
    const footer = Object.entries(files).find(([name, data]) => /footer\d/.test(name) && words(data));
    assert.match(footer[1], /NUMPAGES/);
});

test("Word numbers nothing itself when the writer did", async () => {
    const files = await parts({ markdown: "## 1. Purpose\n\nText" });
    assert.doesNotMatch(files["word/numbering.xml"], /Article %1/);
});

test("the draft mention goes once the document is approved", async () => {
    const draft = JSON.stringify(await parts({ locale: "fr", status: "review" }));
    assert.match(draft, /Brouillon en relecture/);
    const approved = JSON.stringify(await parts({ locale: "fr", status: "approved" }));
    assert.doesNotMatch(approved, /Brouillon/);
    assert.match(approved, /Approuvé/);
    assert.match(approved, /19 décembre 2026/);
});

test("Arabic runs right to left in Word", async () => {
    const xml = (await parts({ markdown: "Le مركز est ouvert.\n\nهذا نص عربي كامل" }))["word/document.xml"];
    assert.match(xml, /<w:rtl\/>(?:(?!<\/w:r>)[\s\S])*مركز/);
    assert.equal(count(xml, /<w:bidi\/>/g), 1);
});

test("Arabic words are set from the right, letters joined", () => {
    const type = new Typesetter(lookOf(null).typeface);
    const style = { size: 10, leading: 1.5, color: "#000000" };
    const [line] = type.lines([{ text: "Le مركز ثقافي (ouvert) ici" }], 500, style);
    assert.deepEqual(
        line.runs.map((run) => run.text).filter((text) => text.trim()),
        ["Le ", "ثقافي", "مركز", " (ouvert) ici"],
    );
    const joined = type.measure("مركز", "Vazirmatn-Regular.ttf", 10);
    const apart = [..."مركز"].reduce(
        (sum, letter) => sum + type.measure(letter, "Vazirmatn-Regular.ttf", 10),
        0,
    );
    assert.ok(joined < apart);
    const [whole] = type.lines([{ text: "نص عربي" }], 500, style);
    assert.ok(Math.abs(whole.runs.at(-1).x + whole.runs.at(-1).width - 500) < 0.01);
});

test("no line is wider than the page, however long its words", () => {
    const type = new Typesetter(lookOf("procurement").typeface);
    const style = { size: 10, leading: 1.5, color: "#000000" };
    const text = `start ${"x".repeat(900)} https://example.com/${"path/".repeat(60)} end`;
    for (const line of type.lines([{ text }], 200, style)) assert.ok(line.width <= 200.01);
});

test("a page break never strands a heading, and prints a table's header again", () => {
    const row = (name, height, more = {}) => ({ name, height, gap: 0, draw() {}, ...more });
    const names = (pages) => pages.map((page) => page.map(({ row: { name } }) => name));
    assert.deepEqual(names(paginate([row("a", 80), row("heading", 10, { keep: true }), row("b", 20)], 100)), [
        ["a"],
        ["heading", "b"],
    ]);
    const head = row("head", 20);
    const body = [1, 2, 3].map((at) => row(at, 40, { repeat: [head] }));
    assert.deepEqual(names(paginate([head, ...body], 100)), [
        ["head", 1, 2],
        ["head", 3],
    ]);
    assert.deepEqual(
        names(paginate([row("a", 60, { keep: true }), row("b", 60, { keep: true }), row("c", 10)], 100)),
        [["a"], ["b", "c"]],
    );
});

test("the PDF has its pages, contents, links and fonts", async () => {
    const { raw, pages } = await pdf();
    assert.ok(raw.startsWith("%PDF-"));
    assert.equal(pages, 4);
    assert.ok(raw.includes("/URI (https://example.com/port?a=1&b=2)"));
    assert.equal(count(raw, /\/S \/GoTo/g), 4);
    assert.match(raw, /\/Outlines/);
    assert.match(raw, /SourceSerif4-Regular/);
    assert.match(raw, /\/MediaBox \[0 0 595\.28 841\.89\]/);
    assert.ok(!raw.includes("person:"));
});

test("Arabic letters keep their own characters in the PDF, so that it can be searched", async () => {
    const { streams } = await pdf({ markdown: "في المركز" });
    const letters = new Set(
        [...streams.matchAll(/<(06[0-9a-f]{2})>/g)].map(([, code]) =>
            String.fromCharCode(parseInt(code, 16)),
        ),
    );
    for (const letter of "فيركز") assert.ok(letters.has(letter), letter);
});

test("a long table and a row taller than a page go through", async () => {
    const rows = Array.from({ length: 120 }, (_, index) => `| ${index} | line |`).join("\n");
    assert.ok((await pdf({ markdown: `| A | B |\n| --- | --- |\n${rows}` })).pages >= 5);
    assert.ok(
        (await pdf({ markdown: `| A | B |\n| --- | --- |\n| x | ${"word ".repeat(4000)} |` })).pages >= 5,
    );
});

test("odd documents still make files", async () => {
    const odd = [
        "",
        "   \n\n&nbsp;\n",
        "# Supply of trucks",
        "-\n- \n\n1.\n\n>\n\n```\n```\n\n| |\n| --- |",
        `| ${"c | ".repeat(40)}\n|${" --- |".repeat(40)}\n| ${"long-word | ".repeat(40)}`,
        "<b>x</b> <name> <!-- c --> \u0007 \ud800 😀 ![alt](x.png)\n\n<div>block</div>",
        `${Array.from({ length: 12 }, (_, depth) => `${"  ".repeat(depth)}- level ${depth}`).join("\n")}`,
    ];
    for (const markdown of odd)
        for (const format of ["pdf", "docx", "md"]) {
            const { bytes } = await exportDocument(
                { ...INPUT, markdown, version: null, client: "", preset: null },
                format,
            );
            assert.ok(bytes.length > 0);
        }
    const xml = (await parts({ markdown: "a\u0007b \ud800 <name>" }))["word/document.xml"];
    assert.match(words(xml), /ab  \|&lt;name&gt;/);
});

/** A grey picture, as a PNG. */
function png(width, height) {
    const chunk = (type, data) => {
        const body = Buffer.concat([Buffer.from(type), data]);
        const [length, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
        length.writeUInt32BE(data.length);
        sum.writeUInt32BE(crc32(body));
        return Buffer.concat([length, body, sum]);
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(width, 0);
    head.writeUInt32BE(height, 4);
    head.set([8, 0, 0, 0, 0], 8);
    return new Uint8Array(
        Buffer.concat([
            Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            chunk("IHDR", head),
            chunk("IDAT", deflateSync(Buffer.alloc((width + 1) * height, 120))),
            chunk("IEND", Buffer.alloc(0)),
        ]),
    );
}
const address = (id) => `/api/images/org/0b6f1c52-5f0e-4c7e-9d54-0a4c3f0a9c1${id}.png`;
const RICH = `## Plan

Before ![Site plan](${address(1)} "width 316") after

<!-- table: widths 120 auto 240, no header -->
|  |  |  |
| --- | :---: | ---: |
| one<br>**two** | - red<br>  - dark<br>- blue | ![](${address(1)}) |
| \\- no item | 1. first<br>2. second | ![Lost](${address(2)}) |

#### Deep heading

> [!WARNING]
> Mind the step.

<strong>a</strong>b
`;

test("images, widths, lists in cells and callouts are read as the editor means them", () => {
    const { blocks } = readContent(RICH, "x");
    assert.deepEqual(
        blocks.map(({ type }) => type),
        ["heading", "paragraph", "image", "paragraph", "table", "heading", "quote", "paragraph"],
    );
    assert.deepEqual(blocks[2], {
        type: "image",
        image: { address: address(1), width: 316 },
        caption: "Site plan",
    });
    const [, , , , table, deep, quote, marked] = blocks;
    assert.equal(table.header, null);
    assert.deepEqual(table.widths, [120, null, 240]);
    assert.deepEqual(table.align, ["left", "center", "right"]);
    const [[lines, list], [escaped, numbers]] = table.rows;
    assert.deepEqual(
        lines.map((line) => [plainText(line.text), Boolean(line.text[0].bold)]),
        [
            ["one", false],
            ["two", true],
        ],
    );
    assert.equal(list[0].items.length, 2);
    assert.equal(cellText(list[0].items[0].blocks), "red dark");
    assert.equal(cellText(escaped), "- no item");
    assert.deepEqual([numbers[0].ordered, numbers[0].items.length], [true, 2]);
    assert.equal(deep.level, 3, "sections start at level 1");
    assert.equal(quote.callout, "warning");
    assert.deepEqual(marked.text, [{ text: "a", bold: true }, { text: "b" }]);
});

test("a picture is known by its bytes, and drawn as large as in the editor", () => {
    const picture = readPicture(png(1264, 400));
    assert.deepEqual([picture.type, picture.width, picture.height], ["png", 1264, 400]);
    assert.equal(readPicture(new TextEncoder().encode("<html>not a picture at all</html>")), null);
    const jpg = new Uint8Array([
        0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0, 50, 0, 90, 3, 1, 1,
    ]);
    assert.deepEqual([readPicture(jpg).width, readPicture(jpg).height], [90, 50]);
    const size = { full: 453, room: 453, tallest: 560 };
    assert.equal(fitPicture(picture, 316, size).width, 226.5);
    assert.equal(fitPicture(picture, null, size).width, 453);
    assert.equal(fitPicture(readPicture(png(100, 1000)), 632, size).height, 560);
});

test("Word gets images, the widths asked for and the lists in cells", async () => {
    const images = new Map([[address(1), png(40, 20)]]);
    const { bytes } = await exportDocument({ ...INPUT, markdown: RICH, images }, "docx");
    const files = unzipSync(bytes);
    assert.equal(Object.keys(files).filter((name) => /^word\/media\/.+\.png$/.test(name)).length, 1);
    const xml = strFromU8(files["word/document.xml"]);
    assert.equal(count(xml, /<w:drawing>/g), 2);
    assert.match(xml, /descr="Site plan"/);
    assert.match(words(xml), /Image not included · Lost/);
    const widths = [...xml.matchAll(/<w:gridCol w:w="(\d+)"\/>/g)].map(([, width]) => Number(width));
    const at = widths.findIndex((width, index) => Math.abs(widths[index + 2] / width - 2) < 0.01);
    assert.ok(at >= 0, "the third column is twice the first");
    assert.match(xml, /<w:pStyle w:val="TableText"\/>(?:(?!<\/w:pPr>).)*<w:numPr>/);
    assert.doesNotMatch(xml, /<w:tblHeader\/>/);
    assert.match(words(xml), /Warning\|Mind the step/);
});

test("the PDF gets them too, and a damaged image doesn't stop it", async () => {
    const images = new Map([[address(1), png(40, 20)]]);
    const { raw } = await pdf({ markdown: RICH, images });
    assert.match(raw, /\/Subtype \/Image/);
    const broken = png(40, 20).fill(0, 40);
    for (const bad of [broken, new Uint8Array(0), new Uint8Array([0xff, 0xd8, 0xff])])
        assert.ok((await pdf({ markdown: RICH, images: new Map([[address(1), bad]]) })).pages >= 3);
    const tall = `| A |\n| --- |\n| ${"line<br>".repeat(300)}![](${address(1)}) |`;
    assert.ok((await pdf({ markdown: tall, images })).pages >= 6);
});

test("in Markdown, images keep an address that opens for members", async () => {
    const { bytes } = await exportDocument({ ...INPUT, markdown: RICH, origin: "https://example.com" }, "md");
    const text = new TextDecoder().decode(bytes);
    assert.equal(count(text, /\]\(https:\/\/example\.com\/api\/images\//g), 3);
    assert.match(text, /<!-- table: widths 120 auto 240, no header -->/);
});

test("files are named after the document, and Markdown loses the tags' addresses", async () => {
    const file = await exportDocument(
        { ...INPUT, title: "Étude: a/b?", markdown: "See [#Fleet](project:p1)." },
        "md",
    );
    assert.equal(file.name, "Étude a b v2.md");
    assert.equal(new TextDecoder().decode(file.bytes), "# Étude: a/b?\n\nSee **#Fleet**.\n");
    assert.equal(
        (await exportDocument({ ...INPUT, title: "...", version: null }, "pdf")).name,
        "document.pdf",
    );
});
