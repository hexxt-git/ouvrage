import { toDocx } from "./docx.js";
import { type ExportFormat, type ExportInput, prepare } from "./input.js";
import { toMarkdown } from "./markdown.js";
import { toPdf } from "./pdf/index.js";
import { fileName } from "./text.js";

export type { ExportFormat, ExportInput } from "./input.js";

export const EXPORT_MIMES: Record<ExportFormat, string> = {
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    pdf: "application/pdf",
    md: "text/markdown; charset=utf-8",
};

export type ExportedFile = { bytes: Uint8Array; mime: string; name: string };

/** Turns a document into a file ready to print, stamp and sign, or to go on editing elsewhere. */
export async function exportDocument(input: ExportInput, format: ExportFormat): Promise<ExportedFile> {
    const bytes =
        format === "md"
            ? new TextEncoder().encode(toMarkdown(input))
            : format === "pdf"
              ? await toPdf(prepare(input))
              : await toDocx(prepare(input));
    return { bytes, mime: EXPORT_MIMES[format], name: fileName(input.title, input.version, format) };
}
