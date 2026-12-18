import { z } from "zod";

export const DOCUMENT_KINDS = ["prd", "brd", "srs", "frd", "other"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const DOCUMENT_TITLE_MAX = 200;

export const documentTitleSchema = z.string().trim().min(1).max(DOCUMENT_TITLE_MAX);

export const createDocumentInput = z.object({
    title: documentTitleSchema,
    kind: z.enum(DOCUMENT_KINDS),
});
export type CreateDocumentInput = z.infer<typeof createDocumentInput>;

export type DocumentSummary = {
    id: string;
    title: string;
    kind: DocumentKind;
    createdAt: Date;
    updatedAt: Date;
};
