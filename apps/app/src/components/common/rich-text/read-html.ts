import { DOMParser as NodeParser, type Node, type Schema } from "@tiptap/pm/model";

const BLOCKS =
    /^<(?:table|p|div|ul|ol|dl|h[1-6]|blockquote|pre|details|figure|section|article|center|img|hr|b|strong|i|em|a|span)[\s/>]/i;

const NUMBER = /^[-+−~≈<>≤≥]?\s?\d[\d\s.,]*\s?\S{0,4}$/;

function rename(element: Element, name: string) {
    const made = element.ownerDocument.createElement(name);
    made.append(...element.childNodes);
    element.replaceWith(made);
    return made;
}
const unwrap = (element: Element) => element.replaceWith(...element.childNodes);

/** Markdown has no merged cells: the first keeps the text, and the others it covered are empty. */
function splitCells(table: HTMLTableElement) {
    const taken: Record<string, true> = {};
    const rows = [...table.rows];
    rows.forEach((row, at) => {
        let column = 0;
        for (const cell of [...row.cells]) {
            while (taken[`${at},${column}`]) {
                cell.before(row.ownerDocument.createElement("td"));
                column++;
            }
            const wide = Math.min(cell.colSpan || 1, 60);
            const tall = Math.min(cell.rowSpan || 1, rows.length - at);
            for (let down = 1; down < tall; down++)
                for (let across = 0; across < wide; across++) taken[`${at + down},${column + across}`] = true;
            for (let across = 1; across < wide; across++) cell.after(row.ownerDocument.createElement("td"));
            cell.removeAttribute("colspan");
            cell.removeAttribute("rowspan");
            column += wide;
        }
        while (taken[`${at},${column}`]) {
            row.append(row.ownerDocument.createElement("td"));
            column++;
        }
    });
    const width = Math.max(0, ...rows.map((row) => row.cells.length));
    for (const row of rows)
        while (row.cells.length < width) row.append(row.ownerDocument.createElement("td"));
}

/** Spreadsheets don't say which row is the header: one whose cells are all filled, and none with a figure. */
const looksLikeHeader = ({ rows }: HTMLTableElement) =>
    rows.length > 1 &&
    rows[0]!.cells.length > 1 &&
    [...rows[0]!.cells].every(({ textContent }) => textContent!.trim() && !NUMBER.test(textContent!.trim()));

function tidyTable(table: HTMLTableElement) {
    for (const inner of [...table.querySelectorAll("table")]) {
        const lines = [...inner.rows].map((row) => {
            const line = table.ownerDocument.createElement("p");
            line.textContent = [...row.cells].map((cell) => cell.textContent!.trim()).join(" · ");
            return line;
        });
        inner.replaceWith(...lines);
    }
    splitCells(table);
    const headed = table.querySelector("th") !== null || looksLikeHeader(table);
    [...table.rows].forEach((row, at) => {
        for (const cell of [...row.cells]) {
            for (const block of cell.querySelectorAll("h1,h2,h3,h4,h5,h6,blockquote,pre")) rename(block, "p");
            for (const rule of cell.querySelectorAll("hr")) rule.remove();
            const wanted = headed && at === 0 ? "TH" : "TD";
            if (cell.tagName === wanted) continue;
            const { textAlign } = cell.style;
            rename(cell, wanted.toLowerCase()).style.textAlign = textAlign;
        }
    });
}

/** Word writes its lists as paragraphs, with the marker typed in front. */
function readWordLists(root: ParentNode) {
    const items = [...root.querySelectorAll<HTMLElement>("p, h1, h2, h3, h4, h5, h6")].filter((item) =>
        /mso-list:\s*l\d/i.test(item.getAttribute("style") ?? ""),
    );
    let open: { list: HTMLElement; level: number }[] = [];
    let last: Element | null = null;
    for (const item of items) {
        const level = Number(/level(\d+)/i.exec(item.getAttribute("style")!)?.[1] ?? 1);
        const marker = [...item.querySelectorAll("span")].find((span) =>
            /mso-list:\s*Ignore/i.test(span.getAttribute("style") ?? ""),
        );
        const name = /^\s*(?:\d+|[a-z]{1,4})[.)]/i.test(marker?.textContent ?? "") ? "ol" : "ul";
        marker?.remove();
        if (item.previousElementSibling !== last) open = [];
        open = open.filter((list) => list.level <= level);
        const made = item.ownerDocument.createElement("li");
        if (!open.length || open.at(-1)!.level < level) {
            const list = item.ownerDocument.createElement(name);
            const parent = open.at(-1)?.list.lastElementChild;
            if (parent) parent.append(list);
            else item.before(list);
            open.push({ list, level });
        }
        const line = item.ownerDocument.createElement("p");
        line.append(...item.childNodes);
        made.append(line);
        open.at(-1)!.list.append(made);
        item.remove();
        last = open[0]!.list;
    }
}

/** Takes out of copied HTML what other programs put in it and a document can't hold. */
export function cleanHtml(body: HTMLElement) {
    for (const junk of body.querySelectorAll("style, script, title, meta, link, template, xml"))
        junk.remove();
    // Google Docs wraps everything in a `b` that isn't bold.
    for (const wrapper of body.querySelectorAll('b[id^="docs-internal"], google-sheets-html-origin'))
        unwrap(wrapper);
    for (const tag of [...body.getElementsByTagName("*")].filter(({ tagName }) => tagName.includes(":")))
        unwrap(tag);
    readWordLists(body);
    for (const image of body.querySelectorAll("img"))
        if (/^file:/i.test(image.getAttribute("src") ?? "")) image.remove();
    for (const table of [...body.querySelectorAll("table")])
        if (!table.parentElement?.closest("table")) tidyTable(table);
}

/** The blocks that HTML inside Markdown stands for; null when it is only text with angle brackets. */
export function readHtml(html: string, schema: Schema): Node[] | null {
    if (!BLOCKS.test(html) || typeof DOMParser === "undefined") return null;
    const { body } = new DOMParser().parseFromString(html, "text/html");
    cleanHtml(body);
    const nodes: Node[] = [];
    NodeParser.fromSchema(schema)
        .parse(body)
        .forEach((node) => void nodes.push(node));
    const empty = nodes.every((node) => !node.isAtom && !node.childCount);
    return empty ? null : nodes;
}
