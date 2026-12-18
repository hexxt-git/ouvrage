import { UnreadableFileError, type Extracted } from "./types.js";
import { child, childrenOf, descendants, markdownTable, relations, unpack, xmlOf, type Node } from "./xml.js";

const ROWS_MAX = 2000;
const COLUMNS_MAX = 40;
const SHEETS_MAX = 30;

const columnOf = (address: string) =>
    [...(/^[A-Z]+/.exec(address)?.[0] ?? "A")].reduce(
        (all, letter) => all * 26 + letter.charCodeAt(0) - 64,
        0,
    ) - 1;

/** Formats Excel has without writing them in the file. */
const DATES = new Set([14, 15, 16, 17, 22, 27, 30, 36, 50, 57]);
const TIMES = new Set([18, 19, 20, 21, 45, 46, 47]);

type Form = "date" | "time" | "percent" | "number";

function formOf(id: number, code: string | undefined): Form {
    if (DATES.has(id)) return "date";
    if (TIMES.has(id)) return "time";
    if (id === 9 || id === 10) return "percent";
    const bare = (code ?? "").replace(/"[^"]*"|\\.|\[[^\]]*\]/g, "").split(";")[0]!;
    if (/[yd]/i.test(bare)) return "date";
    if (/[hs]/i.test(bare)) return "time";
    return bare.includes("%") ? "percent" : "number";
}

const tidy = (number: number) => String(Number(number.toPrecision(12)));

function shown(raw: string, form: Form, from1904: boolean): string {
    const number = Number(raw);
    if (raw === "" || !Number.isFinite(number)) return raw;
    if (form === "percent") return `${tidy(number * 100)}%`;
    if (form === "number") return tidy(number);
    // Days since the end of 1899: Excel believes 1900 was a leap year.
    const moment = new Date(Math.round((number + (from1904 ? 1462 : 0) - 25569) * 86_400) * 1000);
    if (Number.isNaN(moment.getTime())) return raw;
    const [day, time] = moment.toISOString().split("T") as [string, string];
    if (form === "time" && number < 1) return time.slice(0, 5);
    return number % 1 ? `${day} ${time.slice(0, 5)}` : day;
}

const richText = (node: Node) => [...descendants(node, "t")].map(({ text }) => text).join("");

export function xlsx(bytes: Uint8Array): Extracted {
    const parts = unpack(bytes, (name) =>
        /^xl\/(?:workbook|sharedStrings|styles)\.xml$|^xl\/_rels\/workbook\.xml\.rels$|^xl\/worksheets\/[^/]+\.xml$/.test(
            name,
        ),
    );
    const workbook = child(xmlOf(parts, "xl/workbook.xml"), "workbook");
    if (!workbook) throw new UnreadableFileError("there is no sheet in this Excel file");
    const from1904 = /^(?:1|true)$/.test(child(workbook, "workbookPr")?.attributes.date1904 ?? "");
    const targets = relations(parts, "xl", "workbook.xml");
    const strings = childrenOf(child(xmlOf(parts, "xl/sharedStrings.xml"), "sst"), "si").map((item) =>
        // `rPh` holds how a word is pronounced.
        richText({ ...item, children: item.children.filter(({ name }) => name !== "rPh") }),
    );
    const styles = child(xmlOf(parts, "xl/styles.xml"), "styleSheet");
    const codes = new Map(
        childrenOf(child(styles, "numFmts"), "numFmt").map(({ attributes }) => [
            Number(attributes.numFmtId),
            attributes.formatCode,
        ]),
    );
    const forms = childrenOf(child(styles, "cellXfs"), "xf").map(({ attributes }) => {
        const id = Number(attributes.numFmtId ?? 0);
        return formOf(id, codes.get(id));
    });

    const all = childrenOf(child(workbook, "sheets"), "sheet");
    const visible = all.filter(({ attributes }) => !attributes.state || attributes.state === "visible");
    let rowsLeft = 0;
    const tables = visible.slice(0, SHEETS_MAX).flatMap(({ attributes }) => {
        const data = child(
            child(xmlOf(parts, targets.get(attributes.id ?? "") ?? ""), "worksheet"),
            "sheetData",
        );
        const rows = childrenOf(data, "row")
            .map((row) => {
                const cells: string[] = [];
                childrenOf(row, "c").forEach((cell, at) => {
                    const { r, t, s } = cell.attributes;
                    const column = r ? columnOf(r) : at;
                    if (column >= COLUMNS_MAX) return;
                    const raw = child(cell, "v")?.text ?? "";
                    cells[column] =
                        t === "s"
                            ? (strings[Number(raw)] ?? "")
                            : t === "inlineStr"
                              ? richText(cell)
                              : t === "b"
                                ? raw === "1"
                                    ? "TRUE"
                                    : "FALSE"
                                : t === "str" || t === "e"
                                  ? raw
                                  : shown(raw, forms[Number(s ?? 0)] ?? "number", from1904);
                });
                return Array.from(cells, (text) => text?.trim() ?? "");
            })
            .filter((row) => row.some(Boolean));
        if (!rows.length) return [];
        rowsLeft += Math.max(0, rows.length - ROWS_MAX);
        const kept = rows.slice(0, ROWS_MAX);
        const width = Math.max(...kept.map(({ length }) => length));
        const used = Array.from({ length: width }, (_, at) => at).filter((at) => kept.some((row) => row[at]));
        const name = `## ${attributes.name ?? ""}`;
        // Lines above a table hold its title: one cell each.
        const start = kept.findIndex((row) => row.filter(Boolean).length > 1);
        const before = kept.slice(0, start === -1 ? kept.length : start).map((row) => row.find(Boolean)!);
        const table =
            start === -1
                ? []
                : [markdownTable(kept.slice(start).map((row) => used.map((at) => row[at] ?? "")))];
        return [[name, ...before, ...table].join("\n\n")];
    });
    return {
        pieces: [{ page: null, text: tables.join("\n\n"), image: null }],
        leftOut: [
            { what: "sheets", count: all.length - Math.min(visible.length, SHEETS_MAX) },
            { what: "rows", count: rowsLeft },
        ],
    };
}
