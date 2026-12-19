import {
    AlignmentType,
    BorderStyle,
    Document,
    ExternalHyperlink,
    type FileChild,
    Footer,
    Header,
    HeadingLevel,
    HeightRule,
    ImageRun,
    type IParagraphOptions,
    type IParagraphStyleOptions,
    type IRunOptions,
    LeaderType,
    LevelFormat,
    LevelSuffix,
    LineRuleType,
    Packer,
    PageNumber,
    Paragraph,
    ShadingType,
    Tab,
    Table,
    TableCell,
    TableLayoutType,
    TableOfContents,
    TableRow,
    TabStopType,
    TextRun,
    WidthType,
} from "docx";
import { estimatePageNumbersWith } from "docx/layout";
import {
    type Block,
    type Cell,
    cellText,
    headingsOf,
    type Inline,
    type Level,
    plainText,
    type Span,
} from "./content.js";
import type { Prepared } from "./input.js";
import { COLORS, fontFile, headingNumbers } from "./look.js";
import { CELL_X, fitColumns, INDENT } from "./pdf/columns.js";
import { Typesetter } from "./pdf/type.js";
import { fitPicture } from "./picture.js";
import { isRightToLeft, splitArabic } from "./text.js";

/** Word counts lengths in twentieths of a point, and type in half points. */
const twips = (points: number) => Math.round(points * 20);
const halves = (points: number) => Math.round(points * 2);
const hex = (color: string) => color.slice(1);

const SIDE = 71;
const TEXT_WIDTH = 595.28 - SIDE * 2;
/** An image is no taller than this, in points, on a page and in a cell. */
const TALLEST = 560;
const TALLEST_IN_CELL = 220;
/** Word's images are sized in pixels, 96 to the inch. */
const pixels = (points: number) => Math.round((points * 96) / 72);
const DEEPEST = 8;

const HEADINGS = {
    1: HeadingLevel.HEADING_1,
    2: HeadingLevel.HEADING_2,
    3: HeadingLevel.HEADING_3,
    4: HeadingLevel.HEADING_4,
} as const;
const line = (color: string, size = 4) => ({ style: BorderStyle.SINGLE, size, color: hex(color), space: 0 });
const NO_LINE = { style: BorderStyle.NONE, size: 0, color: "auto" };
const NO_LINES = {
    top: NO_LINE,
    bottom: NO_LINE,
    left: NO_LINE,
    right: NO_LINE,
    insideHorizontal: NO_LINE,
    insideVertical: NO_LINE,
};

function runs(text: Inline, more: IRunOptions = {}): (TextRun | ExternalHyperlink)[] {
    return text.flatMap((span): (TextRun | ExternalHyperlink)[] => {
        const made = splitArabic(span.text).flatMap((part) =>
            part.text.split("\n").map(
                (words, index) =>
                    new TextRun({
                        ...more,
                        ...marks(span),
                        text: words,
                        break: index ? 1 : 0,
                        rightToLeft: part.arabic || undefined,
                    }),
            ),
        );
        return span.href ? [new ExternalHyperlink({ link: span.href, children: made })] : made;
    });
}

/** Only says what is so: a mark set to false would undo the paragraph's style. */
const marks = ({ bold, italic, strike, code, href }: Span): IRunOptions => ({
    ...(bold && { bold }),
    ...(italic && { italics: true }),
    ...(strike && { strike }),
    ...((code || href) && { style: code ? "InlineCode" : "Hyperlink" }),
});

function paragraph(text: Inline, options: IParagraphOptions = {}, run: IRunOptions = {}) {
    const rightToLeft = isRightToLeft(plainText(text));
    return new Paragraph({
        ...(rightToLeft && { bidirectional: true }),
        ...options,
        children: runs(text, run),
    });
}

const plain = (text: string, options: IParagraphOptions = {}) => paragraph([{ text }], options);

const ALIGNMENTS = {
    left: AlignmentType.LEFT,
    center: AlignmentType.CENTER,
    right: AlignmentType.RIGHT,
} as const;

type Place = {
    depth: number;
    quoted: boolean;
    /** Of every paragraph of a table's cell. */
    cell?: { options: IParagraphOptions; run: IRunOptions; room: number };
};

class Body {
    private lists = 0;
    private type: Typesetter;
    private size: number;
    private pictures: Prepared["pictures"];
    private wording: Prepared["wording"];
    /** Where the ordered lists start, each a numbering of its own. */
    readonly starts = new Set<number>();

    /** `opening` is the block that starts the text's first page. */
    constructor(
        { look: { typeface }, pictures, wording }: Pick<Prepared, "look" | "pictures" | "wording">,
        private opening?: Block,
        /** Headings start with a number, so on the left whatever their language. */
        private numbered = false,
    ) {
        this.pictures = pictures;
        this.wording = wording;
        this.type = new Typesetter(typeface);
        this.size = typeface.size;
    }

    blocks(all: Block[], place: Place = { depth: 0, quoted: false }): FileChild[] {
        return all.flatMap((block) => this.block(block, place));
    }

    private block(block: Block, place: Place): FileChild[] {
        const indent = place.depth ? { indent: { left: twips(INDENT * place.depth) } } : {};
        switch (block.type) {
            case "heading":
                return [
                    paragraph(block.text, {
                        heading: HEADINGS[block.level],
                        ...(this.numbered && { bidirectional: false }),
                        ...(block === this.opening && { pageBreakBefore: true, spacing: { before: 0 } }),
                    }),
                ];
            case "paragraph":
                if (place.cell)
                    return [paragraph(block.text, { ...indent, ...place.cell.options }, place.cell.run)];
                return [paragraph(block.text, place.quoted ? { style: "Quote" } : indent)];
            case "image":
                return this.image(block, place, indent);
            case "quote":
                if (!block.callout) return this.blocks(block.blocks, { ...place, quoted: true });
                return [
                    paragraph([{ text: this.wording.callouts[block.callout], bold: true }], {
                        ...indent,
                        keepNext: true,
                        spacing: { before: twips(8), after: twips(2) },
                        border: { top: { ...line(COLORS.strong), space: 6 } },
                    }),
                    ...this.blocks(block.blocks, place),
                    new Paragraph({ style: "Rule" }),
                ];
            case "rule":
                return [new Paragraph({ style: "Rule" })];
            case "code": {
                const lines = block.text.split("\n");
                return lines.map(
                    (text, index) =>
                        new Paragraph({
                            style: "CodeBlock",
                            ...indent,
                            keepNext: index < lines.length - 1 && lines.length < 30,
                            spacing: {
                                before: index ? 0 : twips(8),
                                after: index < lines.length - 1 ? 0 : twips(8),
                            },
                            children: [new TextRun({ text })],
                        }),
                );
            }
            case "list":
                return this.list(block, place);
            case "table":
                return [this.table(block), new Paragraph({ style: "AfterTable" })];
        }
    }

    private image(
        { image, caption }: Extract<Block, { type: "image" }>,
        { cell }: Place,
        indent: IParagraphOptions,
    ): FileChild[] {
        const picture = this.pictures.get(image.address);
        if (!picture) {
            const { noImage } = this.wording;
            return [
                paragraph(
                    [{ text: caption ? `${noImage} · ${caption}` : noImage }],
                    { ...indent, ...cell?.options },
                    { ...cell?.run, color: hex(COLORS.muted) },
                ),
            ];
        }
        const { width, height } = fitPicture(picture, image.width, {
            full: TEXT_WIDTH,
            room: cell?.room ?? TEXT_WIDTH,
            tallest: cell ? TALLEST_IN_CELL : TALLEST,
        });
        const drawn = new Paragraph({
            ...indent,
            ...cell?.options,
            keepNext: Boolean(caption) && !cell,
            children: [
                new ImageRun({
                    type: picture.type,
                    data: picture.bytes,
                    transformation: { width: pixels(width), height: pixels(height) },
                    altText: { name: caption || "Image", description: caption, title: caption },
                }),
            ],
        });
        return caption && !cell ? [drawn, plain(caption, { ...indent, style: "Caption" })] : [drawn];
    }

    private table(table: Extract<Block, { type: "table" }>) {
        const { header, rows, align } = table;
        const { size, widths } = fitColumns(this.type, table, {
            width: TEXT_WIDTH,
            full: TEXT_WIDTH,
            body: { size: this.size, leading: 1.4, color: COLORS.ink },
            imageWidth: ({ image }) => {
                const picture = this.pictures.get(image.address);
                const room = { full: TEXT_WIDTH, room: TEXT_WIDTH, tallest: TALLEST_IN_CELL };
                return picture ? fitPicture(picture, image.width, room).width : 0;
            },
        });
        const run = size < this.size - 0.5 ? { size: halves(size) } : {};
        const row = (cells: Cell[], head: boolean, keepNext = head) =>
            new TableRow({
                tableHeader: head,
                // A row taller than a page has to be cut somewhere.
                cantSplit: cells.every((cell) => cellText(cell).length < 1200),
                children: cells.map(
                    (cell, column) =>
                        new TableCell({
                            width: { size: twips(widths[column]!), type: WidthType.DXA },
                            ...(head && {
                                shading: { type: ShadingType.CLEAR, color: "auto", fill: hex(COLORS.band) },
                                borders: { top: line(COLORS.strong), bottom: line(COLORS.strong) },
                            }),
                            children: this.cell(cell, {
                                options: {
                                    style: head ? "TableHeading" : "TableText",
                                    keepNext,
                                    ...(align[column] !== "left" && {
                                        alignment: ALIGNMENTS[align[column]!],
                                    }),
                                },
                                run,
                                room: widths[column]! - CELL_X * 2,
                            }),
                        }),
                ),
            });
        return new Table({
            width: { size: twips(widths.reduce((sum, width) => sum + width, 0)), type: WidthType.DXA },
            columnWidths: widths.map(twips),
            layout: TableLayoutType.FIXED,
            margins: { top: twips(4), bottom: twips(4), left: twips(CELL_X), right: twips(CELL_X) },
            borders: {
                top: line(COLORS.strong),
                bottom: line(COLORS.strong),
                left: line(COLORS.line),
                right: line(COLORS.line),
                insideHorizontal: line(COLORS.line),
                insideVertical: line(COLORS.line),
            },
            rows: [
                ...(header ? [row(header, true)] : []),
                ...rows.map((cells, index) =>
                    row(cells, false, rows.length > 2 && (!index || index === rows.length - 2)),
                ),
            ],
        });
    }

    /** Word wants a paragraph in every cell. */
    private cell(blocks: Cell, cell: NonNullable<Place["cell"]>) {
        // Nothing in a cell makes a table.
        const made = this.blocks(blocks, { depth: 0, quoted: false, cell }) as Paragraph[];
        return made.length ? made : [new Paragraph(cell.options)];
    }

    private list(list: Extract<Block, { type: "list" }>, place: Place): FileChild[] {
        const instance = ++this.lists;
        const level = Math.min(place.depth, DEEPEST);
        if (list.ordered) this.starts.add(list.start);
        return list.items.flatMap(({ checked, blocks }) => {
            const reference =
                checked === null
                    ? list.ordered
                        ? `numbers-${list.start}`
                        : "bullets"
                    : checked
                      ? "checked"
                      : "unchecked";
            const [first, ...rest] = blocks;
            const leads = first?.type === "paragraph";
            return [
                paragraph(
                    leads ? first.text : [],
                    {
                        style: "ListParagraph",
                        ...place.cell?.options,
                        numbering: { reference, level, instance },
                    },
                    place.cell?.run,
                ),
                ...this.blocks(leads ? rest : blocks, { ...place, depth: place.depth + 1 }),
            ];
        });
    }
}

function cover({ look, title, kind, company, content, mention, details, wording }: Prepared): FileChild[] {
    const { size } = look.typeface;
    const large = title.length > 110 ? 20 : title.length > 60 ? 25 : 30;
    const text = (words: string, options: IParagraphOptions, run: IRunOptions) =>
        new Paragraph({
            ...options,
            ...(isRightToLeft(words) && { bidirectional: true }),
            children: runs([{ text: words }], run),
        });
    return [
        text(company, { spacing: { after: twips(140) } }, { bold: true, size: halves(size + 3) }),
        text(
            kind,
            { spacing: { after: twips(6) } },
            { bold: true, size: halves(size + 3), color: hex(look.accent) },
        ),
        text(title, { style: "Title" }, { size: halves(large) }),
        ...(content.subtitle ? [plain(content.subtitle, { style: "Subtitle" })] : []),
        ...(mention
            ? [
                  new Paragraph({
                      spacing: { before: twips(14) },
                      children: [
                          new TextRun({
                              text: `\u00a0\u00a0${mention}\u00a0\u00a0`,
                              bold: true,
                              color: hex(COLORS.draft),
                              shading: {
                                  type: ShadingType.CLEAR,
                                  color: "auto",
                                  fill: hex(COLORS.draftSoft),
                              },
                          }),
                          new TextRun({ text: `\u00a0 ${wording.notApproved}`, color: hex(COLORS.draft) }),
                      ],
                  }),
              ]
            : []),
        new Paragraph({ spacing: { before: twips(110), after: 0 }, children: [] }),
        new Table({
            width: { size: twips(TEXT_WIDTH), type: WidthType.DXA },
            columnWidths: [twips(92), twips(TEXT_WIDTH - 92)],
            layout: TableLayoutType.FIXED,
            margins: { top: twips(5), bottom: twips(5), left: 0, right: twips(6) },
            borders: {
                ...NO_LINES,
                top: line(COLORS.strong),
                bottom: line(COLORS.line),
                insideHorizontal: line(COLORS.line),
            },
            rows: details.map(
                ([label, value]) =>
                    new TableRow({
                        cantSplit: true,
                        children: [
                            new TableCell({
                                width: { size: twips(92), type: WidthType.DXA },
                                children: [
                                    text(
                                        label,
                                        { style: "TableText" },
                                        { color: hex(COLORS.muted), size: halves(size) },
                                    ),
                                ],
                            }),
                            new TableCell({
                                width: { size: twips(TEXT_WIDTH - 92), type: WidthType.DXA },
                                children: [
                                    text(
                                        value,
                                        { style: "TableText", alignment: AlignmentType.LEFT },
                                        { size: halves(size) },
                                    ),
                                ],
                            }),
                        ],
                    }),
            ),
        }),
    ];
}

function signatures({ wording, parties, signatories }: Prepared): FileChild[] {
    const gutter = 18;
    const width = (TEXT_WIDTH - gutter) / 2;
    const edge = line(COLORS.strong, 6);
    const none = { top: NO_LINE, bottom: NO_LINE, left: NO_LINE, right: NO_LINE };
    const party = (name: string, signatory: string) =>
        new TableCell({
            width: { size: twips(width), type: WidthType.DXA },
            borders: { top: edge, bottom: edge, left: edge, right: edge },
            margins: { top: twips(10), bottom: twips(10), left: twips(12), right: twips(12) },
            children: [
                plain(name, { style: "TableHeading", spacing: { after: twips(10) } }),
                ...[`${wording.name} ${signatory}`.trim(), wording.role, wording.stamp].map((label) =>
                    plain(label, { style: "TableText", spacing: { after: twips(10) } }),
                ),
            ],
        });
    return [
        plain(wording.signatures, { heading: HeadingLevel.HEADING_1, numbering: false }),
        plain(wording.place, { keepNext: true, spacing: { after: twips(14) } }),
        new Table({
            width: { size: twips(TEXT_WIDTH), type: WidthType.DXA },
            columnWidths: [twips(width), twips(gutter), twips(width)],
            layout: TableLayoutType.FIXED,
            borders: NO_LINES,
            rows: [
                new TableRow({
                    cantSplit: true,
                    height: { value: twips(190), rule: HeightRule.ATLEAST },
                    children: [
                        party(parties[0], signatories[0]),
                        new TableCell({
                            width: { size: twips(gutter), type: WidthType.DXA },
                            borders: none,
                            children: [new Paragraph({ style: "TableText" })],
                        }),
                        party(parties[1], signatories[1]),
                    ],
                }),
            ],
        }),
    ];
}

function running({ title, company, mention, details, wording }: Prepared) {
    const version = details.find(([label]) => label === wording.version);
    const left = [company, version?.join(" ")].filter(Boolean).join(" · ");
    const tabStops = [{ type: TabStopType.RIGHT, position: twips(TEXT_WIDTH) }];
    const short = title.length > 75 ? `${title.slice(0, 74).trimEnd()}…` : title;
    return {
        header: new Header({
            children: [
                new Paragraph({
                    style: "Header",
                    tabStops,
                    border: { bottom: { ...line(COLORS.line), space: 6 } },
                    children: [
                        ...runs([{ text: short }]),
                        ...(mention
                            ? [
                                  new TextRun({ children: [new Tab()] }),
                                  new TextRun({ text: mention, bold: true, color: hex(COLORS.draft) }),
                              ]
                            : []),
                    ],
                }),
            ],
        }),
        footer: new Footer({
            children: [
                new Paragraph({
                    style: "Footer",
                    tabStops,
                    border: { top: { ...line(COLORS.line), space: 6 } },
                    children: [
                        ...runs([{ text: left }]),
                        new TextRun({
                            children: [new Tab(), PageNumber.CURRENT, " / ", PageNumber.TOTAL_PAGES],
                        }),
                    ],
                }),
            ],
        }),
    };
}

function styles({ look, locale, content }: Prepared) {
    const { size, name, wordArabic } = look.typeface;
    const font = { ascii: name, hAnsi: name, eastAsia: name, cs: wordArabic };
    const numbered = headingNumbers(look, content) !== null;
    const heading = (level: Level, points: number, color: string, before: number) => ({
        next: "Normal",
        quickFormat: true,
        run: { font, size: halves(points), bold: true, italics: false, color: hex(color) },
        paragraph: {
            keepNext: true,
            keepLines: true,
            outlineLevel: level - 1,
            spacing: { before: twips(before), after: twips(5), line: 240, lineRule: LineRuleType.AUTO },
            ...(numbered && { numbering: { reference: "headings", level: level - 1 } }),
        },
    });
    const own = (
        id: string,
        styleName: string,
        rest: Omit<IParagraphStyleOptions, "id" | "name">,
    ): IParagraphStyleOptions => ({
        id,
        name: styleName,
        basedOn: "Normal",
        quickFormat: true,
        ...rest,
    });
    const contents = (level: Level) =>
        own(`TOC${level}`, `toc ${level}`, {
            run: { bold: level === 1, color: hex(level === 1 ? COLORS.ink : COLORS.soft) },
            paragraph: {
                spacing: { before: twips(level === 1 ? 6 : 1), after: 0 },
                indent: { left: twips((level - 1) * 16) },
            },
        });
    const small = {
        run: { size: 16, color: hex(COLORS.muted) },
        paragraph: { spacing: { before: 0, after: 0 } },
    };
    return {
        default: {
            document: {
                run: {
                    font,
                    size: halves(size),
                    color: hex(COLORS.ink),
                    language: { value: locale === "fr" ? "fr-FR" : "en-GB", bidirectional: "ar-DZ" },
                },
                paragraph: {
                    spacing: { after: twips(7), line: 276, lineRule: LineRuleType.AUTO },
                    widowControl: true,
                },
            },
            title: {
                run: { font, bold: true, color: hex(COLORS.ink) },
                paragraph: { spacing: { after: twips(6), line: 216, lineRule: LineRuleType.AUTO } },
            },
            heading1: heading(1, size + 5, look.accent, 24),
            heading2: heading(2, size + 2, COLORS.ink, 16),
            heading3: heading(3, size + 0.5, COLORS.soft, 12),
            heading4: heading(4, size, COLORS.muted, 10),
            listParagraph: { quickFormat: true, paragraph: { spacing: { after: twips(3.5) } } },
            hyperlink: { run: { color: hex(COLORS.link), underline: {} } },
        },
        paragraphStyles: [
            own("Subtitle", "Subtitle", { run: { size: halves(size + 3), color: hex(COLORS.soft) } }),
            own("ContentsTitle", "TOC Heading", {
                run: { size: halves(size + 7), bold: true },
                paragraph: { keepNext: true, spacing: { after: twips(10) } },
            }),
            contents(1),
            contents(2),
            contents(3),
            own("Quote", "Quote", {
                run: { color: hex(COLORS.soft) },
                paragraph: {
                    indent: { left: twips(14) },
                    border: { left: { ...line(COLORS.strong, 16), space: 10 } },
                },
            }),
            own("CodeBlock", "Code Block", {
                run: { font: "Consolas", size: halves(size - 1.5), noProof: true },
                paragraph: {
                    spacing: { before: 0, after: 0, line: 264, lineRule: LineRuleType.AUTO },
                    shading: { type: ShadingType.CLEAR, color: "auto", fill: hex(COLORS.band) },
                },
            }),
            own("Caption", "caption", {
                run: { size: halves(size - 1), color: hex(COLORS.muted) },
                paragraph: { spacing: { after: twips(10) } },
            }),
            own("TableText", "Table Text", {
                run: { size: halves(size - 0.5) },
                paragraph: { spacing: { after: 0, line: 252, lineRule: LineRuleType.AUTO } },
            }),
            own("TableHeading", "Table Heading", { basedOn: "TableText", run: { bold: true } }),
            own("AfterTable", "After Table", {
                run: { size: 8 },
                paragraph: { spacing: { after: twips(4), line: 240, lineRule: LineRuleType.AUTO } },
            }),
            own("Rule", "Rule", {
                run: { size: 8 },
                paragraph: {
                    spacing: { before: twips(6), after: twips(12), line: 240, lineRule: LineRuleType.AUTO },
                    border: { bottom: line(COLORS.strong) },
                },
            }),
            own("Header", "header", small),
            own("Footer", "footer", small),
        ],
        characterStyles: [
            {
                id: "InlineCode",
                name: "Inline Code",
                run: {
                    font: "Consolas",
                    noProof: true,
                    shading: { type: ShadingType.CLEAR, color: "auto", fill: hex(COLORS.band) },
                },
            },
        ],
    };
}

type Marker = {
    format: (typeof LevelFormat)[keyof typeof LevelFormat];
    text: (level: number) => string;
    start?: number;
    font?: string;
};

/** Markers hang to the left of the text, each level one step further in. */
function listLevels({ format, text, start, font }: Marker) {
    return Array.from({ length: DEEPEST + 1 }, (_, level) => ({
        level,
        format,
        ...(start !== undefined && { start }),
        text: text(level),
        alignment: AlignmentType.LEFT,
        style: {
            run: { color: hex(COLORS.soft), ...(font && { font }) },
            paragraph: { indent: { left: twips(INDENT * (level + 1)), hanging: twips(INDENT) } },
        },
    }));
}

export async function toDocx(document: Prepared): Promise<Uint8Array> {
    const { look, content, wording, title, company, kind } = document;
    const { name, files } = look.typeface;
    const [opening] = content.blocks;
    const numbers = headingNumbers(look, content);
    const body = new Body(document, opening, numbers !== null);
    const text = body.blocks(content.blocks);
    const { header, footer } = running(document);
    const box = { format: LevelFormat.BULLET, font: "Segoe UI Symbol" };

    const contents = headingsOf(content.blocks).length
        ? [
              plain(wording.contents, { style: "ContentsTitle", pageBreakBefore: true }),
              new TableOfContents(wording.contents, {
                  hyperlink: true,
                  headingStyleRange: "1-3",
                  tabLeader: LeaderType.DOT,
              }),
          ]
        : [];

    const file = new Document({
        title,
        subject: kind,
        creator: company || "Ouvrage",
        lastModifiedBy: company || "Ouvrage",
        description: "",
        fonts: [
            {
                name,
                data: fontFile(files.regular),
                bold: fontFile(files.bold),
                italic: fontFile(files.italic),
                boldItalic: fontFile(files.boldItalic),
            },
        ],
        styles: styles(document),
        numbering: {
            config: [
                { reference: "bullets", levels: listLevels({ format: LevelFormat.BULLET, text: () => "•" }) },
                { reference: "unchecked", levels: listLevels({ ...box, text: () => "☐" }) },
                { reference: "checked", levels: listLevels({ ...box, text: () => "☑" }) },
                ...[...body.starts].map((start) => ({
                    reference: `numbers-${start}`,
                    levels: listLevels({
                        format: LevelFormat.DECIMAL,
                        text: (level) => `%${level + 1}.`,
                        start,
                    }),
                })),
                ...(numbers
                    ? [
                          {
                              reference: "headings",
                              levels: ([1, 2, 3, 4] as const).map((level) => ({
                                  level: level - 1,
                                  format: LevelFormat.DECIMAL,
                                  text: numbers[level],
                                  suffix: LevelSuffix.SPACE,
                                  alignment: AlignmentType.LEFT,
                                  style: {
                                      style: `Heading${level}`,
                                      paragraph: { indent: { left: 0, hanging: 0 } },
                                  },
                              })),
                          },
                      ]
                    : []),
            ],
        },
        pageNumbers: estimatePageNumbersWith({ guess: true }),
        sections: [
            {
                properties: {
                    titlePage: true,
                    page: {
                        size: { width: 11906, height: 16838 },
                        margin: {
                            top: twips(88),
                            bottom: twips(78),
                            left: twips(SIDE),
                            right: twips(SIDE),
                            header: twips(40),
                            footer: twips(34),
                        },
                    },
                },
                headers: { default: header, first: new Header({ children: [new Paragraph({})] }) },
                footers: { default: footer, first: new Footer({ children: [new Paragraph({})] }) },
                children: [
                    ...cover(document),
                    ...contents,
                    ...(opening?.type === "heading"
                        ? []
                        : [new Paragraph({ pageBreakBefore: true, style: "AfterTable" })]),
                    ...text,
                    ...signatures(document),
                ],
            },
        ],
    });
    return new Uint8Array(await Packer.toBuffer(file));
}
