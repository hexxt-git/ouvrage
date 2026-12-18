import { KNOWLEDGE_AREAS, type KnowledgeArea, type KnowledgeOrigin } from "@ouvrage/shared";

/** Which part of the knowledge base is listed, kept in the URL. None means the company's, `project` one tag of it. */
export type KnowledgeView = {
    origin?: Extract<KnowledgeOrigin, "ouvrage">;
    area?: KnowledgeArea;
    project?: string;
};

export const validateKnowledgeView = (search: Record<string, unknown>): KnowledgeView => ({
    origin: search.origin === "ouvrage" ? "ouvrage" : undefined,
    area: KNOWLEDGE_AREAS.find((area) => area === search.area),
    project: typeof search.project === "string" ? search.project : undefined,
});

/** The project a new note starts tagged with. */
export const validateNoteView = (search: Record<string, unknown>): { project?: string } => ({
    project: typeof search.project === "string" ? search.project : undefined,
});

/** Whether a note is open to be changed. */
export const validateSourceView = (search: Record<string, unknown>): { edit?: true } => ({
    edit: search.edit === true ? true : undefined,
});
