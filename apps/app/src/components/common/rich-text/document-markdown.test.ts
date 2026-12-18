import { Editor } from "@tiptap/react";
import { afterEach, expect, test } from "vitest";
import { sampleDocumentStore } from "@ouvrage/shared/sample-document";
import { SAMPLE_PROJECTS } from "@ouvrage/shared/samples";
import { editorExtensions } from "@/components/editor/extensions";
import { fieldContent, markdownReader } from "./content";
import { markdownOf } from "./document-markdown";

let editor: Editor | undefined;
afterEach(() => {
    editor?.destroy();
    editor = undefined;
});

const open = (content: string) =>
    (editor = new Editor({ extensions: editorExtensions, content, contentType: "markdown" }));
const IMAGE = "/api/images/org_1/0b6f1c52-5f0e-4c7e-9d54-0a4c3f0a9c11.png";

/** Each written the one way the editor writes it. */
const BLOCKS: Record<string, string> = {
    headings: "# One\n\n## 1. Two\n\n### 2.1 Three\n\n#### Four",
    "marks in a line":
        "A **bold**, *italic*, ~~gone~~, `code` and [linked](https://example.com/a?b=1&c=2) word.",
    "marks in marks": "**bold *and italic* bold** and ***both***",
    tags: "Ask [@Sara Example](person:sara%40example.com) about [#Fleet](document:p1/d1).",
    "a line break": "One\\\nTwo",
    "a bare address": "See https://example.com/path or write to sara@example.com.",
    "nested lists": "- one\n  - two\n    1. three\n    2. four\n- five",
    "a long numbered list": Array.from(
        { length: 12 },
        (_, at) => `${at + 1}. item\n${" ".repeat(String(at + 1).length + 2)}- under`,
    ).join("\n"),
    "a list that starts later": "3. three\n4. four",
    "paragraphs in an item": "- one\n\n  more of it\n- two",
    checklists: "- [x] done\n- [ ] not yet\n  - [ ] nested",
    "two lists in a row": "- a\n- b\n\n* c\n* d",
    quotes: "> one\n>\n> - two\n>\n> > three",
    callouts: "> [!NOTE]\n> Read this.\n>\n> And this.",
    code: '```ts\nconst a = "**b**";\n\n| not | a table |\n```',
    "code with fences in it": "````\n```\ninside\n```\n````",
    divider: "One\n\n---\n\nTwo",
    "empty lines": "One\n\n\n\nTwo\n\n\n\n\n\nThree",
    tables: "| A | B | C |\n| --- | :---: | ---: |\n| a | **b** | 1 |\n|  | `x\\|y` | 2 |",
    "lines, lists and tags in a cell":
        "| A |\n| --- |\n| one<br>two<br><br>- red<br>  - dark<br>- blue<br>1. first<br>2. second<br>- [x] done |\n| [@Sara](person:sara%40example.com) |",
    "a table's settings":
        "<!-- table: widths 120 auto 240, no header -->\n|  |  |  |\n| --- | --- | --- |\n| a | b | c |",
    images: `![Site plan](${IMAGE} "width 320")\n\n| Photo |\n| --- |\n| ![](${IMAGE})<br>North side |`,
    "characters that look like Markdown":
        "\\# no heading\n\n\\- no list\n\n1\\. no list\n\n\\> no quote\n\nsnake_case, 2 * 3 * 4, a &lt;b> c, R&D, [brackets], 5 < 6, \\*stars\\*, ~5 days",
};

test.each(Object.entries(BLOCKS))(
    "%s come back as they were, and as they are written anew",
    (_, markdown) => {
        const { markdown: manager } = open(markdown);
        expect(editor!.getMarkdown()).toBe(markdown);
        expect(markdownOf({ markdown: manager }).tidy(markdown)).toBe(markdown);
    },
);

const AWKWARD: Record<string, string> = {
    "other people's style":
        "Title\n=====\n\n* one\n* two\n\n+ three\n\nSome __bold__ and _italic_\ntext on two lines  \nand three\n***\n~~~\ncode\n~~~",
    "a padded table": "| A    | B |\n|:-----|--:|\n| long | 1 |\nAfter",
    "no blank lines": "## Heading\nText\n- item\n- item\n## Next\nText",
    "addresses given elsewhere": "See [the rules][r] and [r].\n\n[r]: https://example.com",
    HTML: "<div>\n\nText <b>bold</b> m<sup>2</sup> <br> next\n\n</div>\n\n<!-- a note -->\n\nEnd <name>",
    "a table in HTML": "<table><tr><th>A</th><th>B</th></tr><tr><td colspan=2>1</td></tr></table>",
    "a fence nobody closed": "Text\n\n```\ncode",
    "unfinished marks": "**open *and `odd [link](",
    "what the editor used to write": "One\n\n&nbsp;\n\nTwo &amp; three &lt;four&gt;",
    "other line ends": "One\r\n\r\nTwo\r\n",
    "a heading in an item": "- # Title\n- \n- [ ] \n- text",
    "an image from elsewhere": "![Logo](https://example.com/logo.png) beside",
    nothing: "",
    "only spaces": "  \n\n ",
};

test.each(Object.entries(AWKWARD))(
    "%s: left alone it isn't rewritten, and written anew it says the same",
    (_, markdown) => {
        open(markdown);
        const same = markdown.replace(/\r\n/g, "\n");
        if (markdown.trim()) expect(editor!.getMarkdown()).toBe(same);
        const manager = markdownOf(editor!);
        const tidy = manager.tidy(markdown);
        expect(manager.tidy(tidy)).toBe(tidy);
        const words = (text: string) => manager.read(text).textContent.replace(/\s+/g, "");
        expect(words(tidy)).toBe(words(markdown));
        editor!.state.doc.check();
    },
);

test("the sample documents come back as they were", () => {
    const store = sampleDocumentStore();
    const ids = SAMPLE_PROJECTS.flatMap(({ documents }) => documents.map(({ id }) => id));
    expect(ids.length).toBeGreaterThan(3);
    for (const id of ids) {
        const document = store.get(id);
        if (!document) continue;
        for (const markdown of [document.markdown, ...document.versions.map((version) => version.markdown)]) {
            open(markdown);
            expect(editor!.getMarkdown()).toBe(markdown);
            editor!.destroy();
        }
    }
});

test("an edit changes the block it is in and no other", () => {
    const markdown = AWKWARD["other people's style"]!;
    open(markdown);
    const end = editor!.state.doc.firstChild!.nodeSize - 1;
    editor!.commands.insertContentAt(end, " changed");
    expect(editor!.getMarkdown()).toBe(markdown.replace("Title\n=====", "# Title changed"));
});

test("text typed as it is comes back, whatever is in it", () => {
    const pieces = [
        "*",
        "**",
        "_",
        "`",
        "~~",
        "[",
        "](",
        ")",
        "<b>",
        "&amp;",
        "\\",
        "#",
        "- ",
        "1. ",
        "|",
        "a",
        " ",
        "é",
        "http://x.y",
        "@",
        "!",
        "> ",
        "=",
    ];
    let seed = 7;
    const random = (below: number) => (seed = (seed * 48271) % 2147483647) % below;
    const manager = markdownReader;
    const { nodes, marks } = manager.read("x").type.schema;
    for (let round = 0; round < 400; round++) {
        const content = Array.from({ length: 1 + random(4) }, () => {
            const words = Array.from({ length: 1 + random(5) }, () => pieces[random(pieces.length)]).join("");
            const chosen = [marks.bold!, marks.italic!, marks.strike!].filter(() => random(3) === 0);
            return nodes.paragraph!.schema.text(
                words,
                chosen.map((mark) => mark.create()),
            );
        });
        const paragraph = nodes.paragraph!.create(null, content);
        if (!paragraph.textContent.trim()) continue;
        const squeeze = (text: string) => text.replace(/\s+/g, " ").trim();
        const doc = manager.read(manager.block(paragraph));
        expect(squeeze(doc.textContent), manager.block(paragraph)).toBe(squeeze(paragraph.textContent));
        const table = nodes.table!.create(null, [
            nodes.tableRow!.create(null, nodes.tableHeader!.create(null, paragraph)),
        ]);
        expect(squeeze(manager.read(manager.block(table)).textContent), manager.block(table)).toBe(
            squeeze(paragraph.textContent),
        );
    }
});

test("a short field keeps the words of what it can't hold", () => {
    const field = (single: boolean, content: string) => {
        editor?.destroy();
        editor = new Editor({
            extensions: fieldContent({ single, onEnter: undefined }),
            content,
            contentType: "markdown",
        });
        editor.state.doc.check();
        return editor.getMarkdown();
    };
    const text = `# Title\n\nText\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n![Plan](${IMAGE})\n\n- item`;
    expect(field(false, text)).toBe(text);
    expect(editor!.state.doc.textContent).toBe("TitleTextA · B1 · 2Planitem");
    field(true, text);
    expect(editor!.state.doc.textContent).toBe("Title Text A · B 1 · 2 Plan item");
});

test("a long document is written again quickly after an edit", () => {
    const section = (at: number) =>
        `## Section ${at}\n\n${"A sentence of a **long** document. ".repeat(12)}\n\n- one\n- two\n\n| A | B |\n| --- | --- |\n| 1 | 2 |`;
    open(Array.from({ length: 300 }, (_, at) => section(at)).join("\n\n"));
    editor!.getMarkdown();
    const started = performance.now();
    for (let round = 0; round < 10; round++) {
        editor!.commands.insertContentAt(3, "x");
        editor!.getMarkdown();
    }
    expect((performance.now() - started) / 10).toBeLessThan(60);
});
