import { createCanvas } from "@napi-rs/canvas";
import { strToU8, zipSync } from "fflate";

/** Small real files, made here so that none has to be kept. */

const pack = (parts) =>
    zipSync(
        Object.fromEntries(
            Object.entries(parts).map(([name, part]) => [
                name,
                typeof part === "string" ? strToU8(part) : part,
            ]),
        ),
    );

const W =
    'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
const escaped = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
export const p = (text, properties = "") =>
    `<w:p><w:pPr>${properties}</w:pPr><w:r><w:t xml:space="preserve">${escaped(text)}</w:t></w:r></w:p>`;
export const item = (text, list, level = 0) =>
    p(text, `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${list}"/></w:numPr>`);
export const heading = (text, level = 1) => p(text, `<w:pStyle w:val="Titre${level}"/>`);
export const cell = (text, properties = "") => `<w:tc><w:tcPr>${properties}</w:tcPr>${p(text)}</w:tc>`;
export const row = (...cells) => `<w:tr>${cells.join("")}</w:tr>`;
export const table = (...rows) => `<w:tbl>${rows.join("")}</w:tbl>`;
export const deleted = (text) =>
    `<w:p><w:del><w:r><w:delText>${text}</w:delText><w:t>${text}</w:t></w:r></w:del></w:p>`;
export const embedded = (id) => `<w:p><w:r><w:drawing><a:blip r:embed="${id}"/></w:drawing></w:r></w:p>`;

const level = (at, format, text) =>
    `<w:lvl w:ilvl="${at}"><w:start w:val="1"/><w:numFmt w:val="${format}"/><w:lvlText w:val="${text}"/></w:lvl>`;

/** List 1 numbers articles, 2 is bulleted, 3 is numbered. */
export const wordFile = (body, pictures = {}) =>
    pack({
        "word/document.xml": `<?xml version="1.0"?><w:document ${W}><w:body>${body.join("")}</w:body></w:document>`,
        "word/styles.xml": `<w:styles ${W}><w:style w:styleId="Titre1"><w:name w:val="heading 1"/></w:style><w:style w:styleId="Titre2"><w:name w:val="heading 2"/><w:basedOn w:val="Titre1"/></w:style></w:styles>`,
        "word/numbering.xml": `<w:numbering ${W}>
            <w:abstractNum w:abstractNumId="1">${level(0, "decimal", "Article %1 :")}${level(1, "decimal", "%1.%2")}</w:abstractNum>
            <w:abstractNum w:abstractNumId="2">${level(0, "bullet", "•")}${level(1, "bullet", "o")}</w:abstractNum>
            <w:abstractNum w:abstractNumId="3">${level(0, "decimal", "%1.")}</w:abstractNum>
            <w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num><w:num w:numId="3"><w:abstractNumId w:val="3"/></w:num></w:numbering>`,
        "word/_rels/document.xml.rels": `<Relationships>${Object.keys(pictures)
            .map((name, at) => `<Relationship Id="rId${at + 1}" Target="media/${name}"/>`)
            .join("")}</Relationships>`,
        ...Object.fromEntries(Object.entries(pictures).map(([name, bytes]) => [`word/media/${name}`, bytes])),
    });

/** Cells are numbers, texts, or `{ v, s }` with a style: 1 date, 2 percent, 3 a date of the file's own. */
export const excelFile = (sheets) =>
    pack({
        "xl/workbook.xml": `<workbook xmlns:r="r"><sheets>${sheets
            .map(
                ({ name, hidden }, at) =>
                    `<sheet name="${name}" sheetId="${at + 1}" ${hidden ? 'state="hidden"' : ""} r:id="rId${at + 1}"/>`,
            )
            .join("")}</sheets></workbook>`,
        "xl/_rels/workbook.xml.rels": `<Relationships>${sheets
            .map((_, at) => `<Relationship Id="rId${at + 1}" Target="worksheets/sheet${at + 1}.xml"/>`)
            .join("")}</Relationships>`,
        "xl/styles.xml": `<styleSheet><numFmts><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00 &quot;DZD&quot;"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="9"/><xf numFmtId="164"/><xf numFmtId="165"/></cellXfs></styleSheet>`,
        "xl/sharedStrings.xml":
            "<sst><si><t>Partagé</t></si><si><r><t>En </t></r><r><t>deux</t></r></si></sst>",
        ...Object.fromEntries(
            sheets.map(({ rows }, at) => [
                `xl/worksheets/sheet${at + 1}.xml`,
                `<worksheet><sheetData>${rows
                    .map(
                        (cells, y) =>
                            `<row r="${y + 1}">${cells
                                .map((own, x) => {
                                    if (own === null) return "";
                                    const r = `${String.fromCharCode(65 + x)}${y + 1}`;
                                    if (typeof own === "string")
                                        return `<c r="${r}" t="inlineStr"><is><t>${escaped(own)}</t></is></c>`;
                                    if (typeof own === "number") return `<c r="${r}"><v>${own}</v></c>`;
                                    return own.shared === undefined
                                        ? `<c r="${r}" s="${own.s}"><v>${own.v}</v></c>`
                                        : `<c r="${r}" t="s"><v>${own.shared}</v></c>`;
                                })
                                .join("")}</row>`,
                    )
                    .join("")}</sheetData></worksheet>`,
            ]),
        ),
    });

export function drawing(
    lines = ["Bonjour"],
    { width = 1240, height = 1754, font = "32px sans-serif", tilt = 0 } = {},
) {
    const canvas = createCanvas(width, height);
    const context = canvas.getContext("2d");
    context.fillStyle = "#f4f1e8";
    context.fillRect(0, 0, width, height);
    context.rotate(tilt);
    context.fillStyle = "#222";
    context.font = font;
    lines.forEach((line, at) => context.fillText(line, 120, 160 + at * 48));
    return canvas;
}

/** Pages are lists of `[x, y, text, size]`, or the JPEG that fills the page. */
export function pdfFile(pages) {
    const objects = [];
    const add = (body) => objects.push(body);
    const bytes = (text) => Buffer.from(text, "latin1");
    const stream = (head, data) =>
        Buffer.concat([bytes(`<< ${head} /Length ${data.length} >>\nstream\n`), data, bytes("\nendstream")]);
    const first = 4;
    add(bytes("<< /Type /Catalog /Pages 2 0 R >>"));
    add(
        bytes(
            `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, at) => `${first + at * 3} 0 R`).join(" ")}] >>`,
        ),
    );
    add(bytes("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"));
    pages.forEach((page, at) => {
        const own = first + at * 3;
        const isPicture = page instanceof Uint8Array;
        add(
            bytes(
                `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${own + 1} 0 R /Resources << /Font << /F 3 0 R >> ${isPicture ? `/XObject << /I ${own + 2} 0 R >>` : ""} >> >>`,
            ),
        );
        const draws = isPicture
            ? "q 595 0 0 842 0 0 cm /I Do Q"
            : page
                  .map(
                      ([x, y, text, size = 11]) =>
                          `BT /F ${size} Tf ${x} ${y} Td (${text.replace(/[()\\]/g, "\\$&")}) Tj ET`,
                  )
                  .join("\n");
        add(stream("", bytes(draws)));
        add(
            isPicture
                ? stream(
                      "/Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode",
                      Buffer.from(page),
                  )
                : bytes("null"),
        );
    });
    const parts = [bytes("%PDF-1.4\n")];
    const offsets = [];
    let at = parts[0].length;
    objects.forEach((body, index) => {
        offsets.push(at);
        const whole = Buffer.concat([bytes(`${index + 1} 0 obj\n`), body, bytes("\nendobj\n")]);
        parts.push(whole);
        at += whole.length;
    });
    parts.push(
        bytes(
            `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF`,
        ),
    );
    return new Uint8Array(Buffer.concat(parts));
}
