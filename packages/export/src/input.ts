import type { DocumentKind, DocumentStatus, PresetId } from "@ouvrage/shared";
import { type Block, type Content, type Inline, readContent } from "./content.js";
import { type Look, lookOf } from "./look.js";
import { type Picture, readPicture } from "./picture.js";
import { clean, oneLine, polish } from "./text.js";
import { type Language, longDate, WORDING } from "./wording.js";

export type ExportFormat = "docx" | "pdf" | "md";

export type ExportInput = {
    title: string;
    kind: DocumentKind;
    status: DocumentStatus;
    /** Null before the first version is kept. */
    version: number | null;
    markdown: string;
    /** What is in the images of the text, by address. One that isn't here is only named. */
    images?: Map<string, Uint8Array>;
    /** Where Ouvrage is, for the addresses that lead into it: "https://example.com". */
    origin?: string;
    locale: Language;
    /** The workspace's name. */
    company: string;
    project: string;
    client: string;
    /** Who does the work, once that is known. */
    contractor?: string;
    reference?: string;
    /** Who signs for each party, the client first. */
    signatories?: [string, string];
    date: Date;
    preset: PresetId | null;
};

/** A document ready to be set, the same for Word and PDF. */
export type Prepared = {
    locale: Language;
    look: Look;
    wording: (typeof WORDING)[Language];
    title: string;
    kind: string;
    company: string;
    /** In the header until the document is approved. */
    mention: string | null;
    /** The table on the cover; what isn't known is left out. */
    details: [label: string, value: string][];
    /** Who signs, in two columns. */
    parties: [string, string];
    /** Their names, empty to be filled in by hand. */
    signatories: [string, string];
    content: Content;
    pictures: Map<string, Picture>;
};

function polished(blocks: Block[], locale: Language): Block[] {
    const text = (inline: Inline) =>
        inline.map((span) => (span.code ? span : { ...span, text: polish(span.text, locale) }));
    return blocks.map((block): Block => {
        switch (block.type) {
            case "heading":
            case "paragraph":
                return { ...block, text: text(block.text) };
            case "list":
                return {
                    ...block,
                    items: block.items.map((item) => ({ ...item, blocks: polished(item.blocks, locale) })),
                };
            case "quote":
                return { ...block, blocks: polished(block.blocks, locale) };
            case "table":
                return {
                    ...block,
                    header: block.header?.map((cell) => polished(cell, locale)) ?? null,
                    rows: block.rows.map((row) => row.map((cell) => polished(cell, locale))),
                };
            case "image":
                return { ...block, caption: polish(block.caption, locale) };
            default:
                return block;
        }
    });
}

export function prepare(input: ExportInput): Prepared {
    const { locale, status, version } = input;
    const wording = WORDING[locale];
    const name = (text: string) => polish(oneLine(text), locale);
    const kind = wording.kinds[input.kind];
    const title = name(input.title) || kind;
    const company = name(input.company);
    const client = name(input.client);
    const [signatory, contractorSignatory] = (input.signatories ?? ["", ""]).map(name) as [string, string];
    const contractor = name(input.contractor ?? "");
    const content = readContent(input.markdown, clean(input.title));
    const details: [string, string][] = [
        [wording.reference, name(input.reference ?? "")],
        [wording.project, name(input.project)],
        [wording.client, client],
        [wording.contractor, contractor],
        [wording.date, longDate(input.date, locale)],
        [wording.version, version === null ? "" : String(version)],
        [wording.status, wording.statuses[status]],
    ];
    const pictures = new Map<string, Picture>();
    for (const [address, bytes] of input.images ?? []) {
        const picture = readPicture(bytes);
        if (picture) pictures.set(address, picture);
    }
    return {
        pictures,
        locale,
        look: lookOf(input.preset),
        wording,
        title,
        kind,
        company,
        mention: status === "approved" ? null : wording.mentions[status],
        details: details.filter(([, value]) => value),
        // Without a contractor the client is the second party, or the one who approves.
        signatories: contractor ? [signatory, contractorSignatory] : ["", signatory],
        parties: contractor
            ? [wording.forParty(client || company), wording.forParty(contractor)]
            : company && client && client !== company
              ? [wording.forParty(company), wording.forParty(client)]
              : [wording.preparedBy, wording.approvedBy],
        content: {
            ...content,
            subtitle: content.subtitle && name(content.subtitle),
            blocks: polished(content.blocks, locale),
        },
    };
}
