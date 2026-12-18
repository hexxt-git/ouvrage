import type { CreateDocumentInput, DocumentSummary } from "@ouvrage/shared";
import { returning, type Db } from "./db.js";

const COLUMNS = `"id", "title", "kind", "createdAt", "updatedAt"`;

export async function listDocuments(db: Db, ownerId: string): Promise<DocumentSummary[]> {
    return db.query(`SELECT ${COLUMNS} FROM "document" WHERE "ownerId" = $1 ORDER BY "updatedAt" DESC`, [
        ownerId,
    ]);
}

export async function createDocument(
    db: Db,
    ownerId: string,
    input: CreateDocumentInput,
): Promise<DocumentSummary> {
    const [row] = await db.query(
        `INSERT INTO "document" ("ownerId", "title", "kind") VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
        [ownerId, input.title, input.kind],
    );
    return row;
}

/** Whether a document of this owner was deleted. */
export async function deleteDocument(db: Db, ownerId: string, id: string): Promise<boolean> {
    const rows = await returning(
        db,
        `DELETE FROM "document" WHERE "id" = $1 AND "ownerId" = $2 RETURNING "id"`,
        [id, ownerId],
    );
    return rows.length > 0;
}
