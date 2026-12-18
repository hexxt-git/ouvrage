type Doc = PDFKit.PDFDocument;

/** A slice of the document that no page break goes through. */
export type Row = {
    height: number;
    /** Space above it, dropped at the top of a page. */
    gap: number;
    /** Stays on the same page as the row after it. */
    keep?: boolean;
    /** Rows printed again above it when it starts a page: a table's header. */
    repeat?: Row[];
    /** Space between it and the rows repeated above it. */
    lead?: number;
    /** `gap` is the space above that was really left. */
    draw: (doc: Doc, top: number, gap: number) => void;
    /** The heading it starts. */
    heading?: number;
};

type Placed = { row: Row; top: number; gap: number };
export type Page = Placed[];

/** Shares rows out between pages `height` points tall. */
export function paginate(rows: Row[], height: number): Page[] {
    const pages: Page[] = [];
    let page: Page = [];
    let y = 0;

    const turn = () => {
        pages.push(page);
        page = [];
        y = 0;
    };
    const place = (row: Row) => {
        const starts = !page.length;
        if (starts && row.repeat)
            for (const header of row.repeat) {
                page.push({ row: header, top: y, gap: 0 });
                y += header.height;
            }
        const gap = starts ? (page.length ? (row.lead ?? 0) : 0) : row.gap;
        page.push({ row, top: y + gap, gap });
        y += gap + row.height;
    };

    for (let index = 0; index < rows.length;) {
        let end = index;
        while (rows[end]!.keep && end + 1 < rows.length) end++;
        const group = rows.slice(index, end + 1);
        const needed = group.reduce(
            (total, row, at) => total + row.height + (at || page.length ? row.gap : 0),
            0,
        );
        if (page.length && y + needed > height) turn();
        for (const row of group) {
            // Only reached by a group taller than a page.
            if (page.length && y + row.gap + row.height > height) turn();
            place(row);
        }
        index = end + 1;
    }
    if (page.length) pages.push(page);
    return pages;
}

export const pageOfHeading = (pages: Page[], heading: number) =>
    pages.findIndex((page) => page.some(({ row }) => row.heading === heading));
