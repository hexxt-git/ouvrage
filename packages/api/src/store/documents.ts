import { randomUUID } from "node:crypto";
import {
    DOCUMENTS_PAGE_SIZE,
    VERSION_AT_MOST_MS,
    VERSION_REST_MS,
    settledBy,
    withDetail,
    type AssistantMessage,
    type DetailId,
    type DocumentColumn,
    type DocumentDetails,
    type DocumentKind,
    type DocumentSettings,
    type DocumentStatus,
    type DocumentVersion,
    type EditState,
    type ListDocumentsInput,
    type ListedDocument,
    type ProjectDocument,
    type RecentDocument,
    type SavedDocument,
} from "@ouvrage/shared";
import { readText, stands } from "../issues.js";
import type { Db } from "./db.js";
import { deleteDocumentQuestions } from "./interviews.js";
import { documentIssues, storeIssues } from "./issues.js";
import { PROJECT_PEOPLE, UUID } from "./projects.js";

type Row = {
    id: string;
    title: string;
    status: DocumentStatus;
    markdown: string;
    revision: number;
    messages: AssistantMessage[];
    pendingSince: Date | null;
    pendingEditorIds: string[];
    updatedAt: Date;
    archived: boolean;
};

/** Locks a document of the workspace until the transaction ends. */
async function lock(tx: Db, organizationId: string, id: string): Promise<Row | null> {
    if (!UUID.test(id)) return null;
    const [row]: Row[] = await tx.query(
        `SELECT d."id", d."title", d."status", d."markdown", d."revision", d."messages", d."pendingSince",
                d."pendingEditorIds", d."updatedAt", p."archivedAt" IS NOT NULL AS "archived"
         FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         WHERE d."id" = $1 AND p."organizationId" = $2 FOR UPDATE OF d`,
        [id, organizationId],
    );
    return row ?? null;
}

async function keepVersion(
    tx: Db,
    {
        id,
        markdown,
        pendingEditorIds,
        updatedAt,
    }: Pick<Row, "id" | "markdown" | "pendingEditorIds" | "updatedAt">,
) {
    await tx.query(
        `INSERT INTO "document_version" ("documentId", "markdown", "editorIds", "savedAt") VALUES ($1, $2, $3, $4)`,
        [id, markdown, pendingEditorIds, updatedAt],
    );
}

/**
 * Nothing runs on a timer: the edit that comes after a rest, or after a day of edits, first keeps the text as it
 * was. Until then that text is the document's own, so none is ever missing from the history.
 */
const versionDue = ({ pendingSince, updatedAt }: Row, now: number) =>
    pendingSince !== null &&
    (now - updatedAt.getTime() >= VERSION_REST_MS || now - pendingSince.getTime() >= VERSION_AT_MOST_MS);

/** Puts another text in the document's place; `keep` keeps the one it replaces as a version. */
async function write(tx: Db, row: Row, userId: string, markdown: string, keep: boolean) {
    if (keep) await keepVersion(tx, row);
    const pending = keep ? [] : row.pendingEditorIds;
    const now = new Date();
    await tx.query(
        `UPDATE "document" SET "markdown" = $2, "revision" = "revision" + 1, "updatedAt" = $3, "updatedById" = $4,
             "pendingSince" = $5, "pendingEditorIds" = $6
         WHERE "id" = $1`,
        [
            row.id,
            markdown,
            now,
            userId,
            keep ? now : (row.pendingSince ?? now),
            pending.includes(userId) ? pending : [...pending, userId],
        ],
    );
    return { revision: row.revision + 1, updatedAt: now };
}

/** The first version is the text it starts with. */
export async function insertDocument(
    tx: Db,
    userId: string,
    {
        projectId,
        title,
        kind,
        markdown,
    }: { projectId: string; title: string; kind: DocumentKind; markdown: string },
) {
    // Every date of a document comes from this clock: the database's may be a little off, and versions are in order.
    const updatedAt = new Date();
    const [created]: { id: string }[] = await tx.query(
        `INSERT INTO "document" ("projectId", "title", "kind", "markdown", "updatedById", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING "id"`,
        [projectId, title, kind, markdown, userId, updatedAt],
    );
    const { id } = created!;
    await keepVersion(tx, { id, markdown, pendingEditorIds: [userId], updatedAt });
    return { id, title };
}

type Refused = "notFound" | "locked";

const isLocked = ({ status, archived }: Row) => archived || status === "approved";

/**
 * Saves the text someone wrote from `revision`. When the document has moved on since, nothing is saved and the
 * text as it stands comes back to be merged. `began` is true on a person's first edit since the last version, and
 * `before` is the text it found.
 */
export async function saveText(
    tx: Db,
    organizationId: string,
    userId: string,
    { id, markdown, revision }: { id: string; markdown: string; revision: number },
): Promise<
    Refused | { result: SavedDocument; changed: boolean; began: boolean; title: string; before: string }
> {
    const row = await lock(tx, organizationId, id);
    if (!row) return "notFound";
    if (isLocked(row)) return "locked";
    const same = row.markdown === markdown;
    if (same || row.revision !== revision)
        return {
            result: {
                saved: same,
                markdown: row.markdown,
                revision: row.revision,
                updatedAt: row.updatedAt,
            },
            changed: false,
            began: false,
            title: row.title,
            before: row.markdown,
        };
    const keep = versionDue(row, Date.now());
    const written = await write(tx, row, userId, markdown, keep);
    return {
        result: { saved: true, markdown, ...written },
        changed: true,
        began: keep || !row.pendingEditorIds.includes(userId),
        title: row.title,
        before: row.markdown,
    };
}

export async function restoreText(
    tx: Db,
    organizationId: string,
    userId: string,
    { id, versionId }: { id: string; versionId: string },
): Promise<Refused | { title: string }> {
    const row = await lock(tx, organizationId, id);
    if (!row || !UUID.test(versionId)) return "notFound";
    if (isLocked(row)) return "locked";
    const [version]: { markdown: string }[] = await tx.query(
        `SELECT "markdown" FROM "document_version" WHERE "id" = $1 AND "documentId" = $2`,
        [versionId, id],
    );
    if (!version) return "notFound";
    if (version.markdown !== row.markdown)
        await write(tx, row, userId, version.markdown, row.pendingSince !== null);
    return { title: row.title };
}

/** The title of the document it changed; null when there is none, or it already has that status. */
export async function setDocumentStatus(tx: Db, organizationId: string, id: string, status: DocumentStatus) {
    const row = await lock(tx, organizationId, id);
    if (!row) return "notFound" as const;
    if (row.archived) return "locked" as const;
    if (row.status === status) return null;
    await tx.query(`UPDATE "document" SET "status" = $2 WHERE "id" = $1`, [id, status]);
    return { title: row.title };
}

/** `changed` is false when it already had this title. */
export async function renameDocument(
    tx: Db,
    organizationId: string,
    id: string,
    title: string,
): Promise<Refused | { changed: boolean }> {
    const row = await lock(tx, organizationId, id);
    if (!row) return "notFound";
    if (isLocked(row)) return "locked";
    if (row.title === title) return { changed: false };
    await tx.query(`UPDATE "document" SET "title" = $2 WHERE "id" = $1`, [id, title]);
    return { changed: true };
}

/** `changed` is false when it already had this value. */
export async function setDocumentDetail(
    tx: Db,
    organizationId: string,
    id: string,
    field: DetailId,
    value: string,
): Promise<Refused | { changed: boolean; title: string }> {
    const row = await lock(tx, organizationId, id);
    if (!row) return "notFound";
    if (isLocked(row)) return "locked";
    const [{ details }]: [{ details: DocumentSettings }] = await tx.query(
        `SELECT "details" FROM "document" WHERE "id" = $1`,
        [id],
    );
    if ((details[field] ?? "") === value) return { changed: false, title: row.title };
    await tx.query(`UPDATE "document" SET "details" = $2::jsonb WHERE "id" = $1`, [
        id,
        JSON.stringify(withDetail(details, field, value)),
    ]);
    return { changed: true, title: row.title };
}

/** Deletes a document with its versions, issues and questions; not while its project is archived. */
export async function deleteDocument(
    tx: Db,
    organizationId: string,
    id: string,
    mayRemove: (createdById: string | null) => boolean,
): Promise<Refused | "forbidden" | { title: string }> {
    const row = await lock(tx, organizationId, id);
    if (!row) return "notFound";
    if (row.archived) return "locked";
    const [project]: { createdById: string | null }[] = await tx.query(
        `SELECT p."createdById" FROM "document" d JOIN "project" p ON p."id" = d."projectId" WHERE d."id" = $1`,
        [id],
    );
    if (!mayRemove(project!.createdById)) return "forbidden";
    await tx.query(`DELETE FROM "document" WHERE "id" = $1`, [id]);
    await deleteDocumentQuestions(tx, organizationId, id);
    return { title: row.title };
}

/** `markdown` is the text the answer was given about. */
export async function addMessages(db: Db, id: string, messages: AssistantMessage[], markdown: string) {
    await db.query(
        `UPDATE "document" SET "messages" = "messages" || $2::jsonb, "answeredText" = $3 WHERE "id" = $1`,
        [id, JSON.stringify(messages), markdown],
    );
}

/** Says in the chat what the agent found by itself, in the place of its last such message if nobody spoke since. */
export async function addNote(tx: Db, id: string, text: string) {
    const note: AssistantMessage = {
        id: randomUUID(),
        from: "assistant",
        text,
        quote: null,
        edits: [],
        note: true,
    };
    await tx.query(
        `UPDATE "document" SET "messages" =
             (CASE WHEN "messages"->-1 ? 'note' THEN "messages" - -1 ELSE "messages" END) || $2::jsonb WHERE "id" = $1`,
        [id, JSON.stringify([note])],
    );
}

/** Null before the first answer. */
export async function textAtLastAnswer(db: Db, id: string): Promise<string | null> {
    const [row]: { answeredText: string | null }[] = await db.query(
        `SELECT "answeredText" FROM "document" WHERE "id" = $1`,
        [id],
    );
    return row?.answeredText ?? null;
}

export async function settleProposals(
    tx: Db,
    organizationId: string,
    id: string,
    edits: string[],
    state: EditState,
) {
    const row = await lock(tx, organizationId, id);
    if (!row) return false;
    const messages = row.messages.map((message) => ({
        ...message,
        edits: message.edits.map((edit) => (edits.includes(edit.id) ? { ...edit, state } : edit)),
    }));
    await tx.query(`UPDATE "document" SET "messages" = $2::jsonb WHERE "id" = $1`, [
        id,
        JSON.stringify(messages),
    ]);
    const settled = state === "accepted" ? settledBy(messages, edits).filter((own) => UUID.test(own)) : [];
    if (!settled.length) return true;
    const made = messages.flatMap((message) => message.edits).filter((edit) => edits.includes(edit.id));
    const gone = (await documentIssues(tx, id)).filter(({ id, quote }) => {
        if (!settled.includes(id)) return false;
        // One whose words were changed goes by itself, still counts as caught, and comes back with an undo.
        return !made.some(
            ({ before, after }) =>
                quote &&
                before &&
                (before.includes(quote) || quote.includes(before)) &&
                !after.includes(quote),
        );
    });
    await storeIssues(tx, id, { added: [], changed: [], gone: gone.map((issue) => issue.id) });
    return true;
}

/** A button that was pressed and must not do the same twice. */
export async function settleAction(tx: Db, organizationId: string, id: string, actionId: string) {
    const row = await lock(tx, organizationId, id);
    if (!row) return false;
    const messages = row.messages.map((message) =>
        message.actions
            ? {
                  ...message,
                  actions: message.actions.map((own) => (own.id === actionId ? { ...own, done: true } : own)),
              }
            : message,
    );
    await tx.query(`UPDATE "document" SET "messages" = $2::jsonb WHERE "id" = $1`, [
        id,
        JSON.stringify(messages),
    ]);
    return true;
}

const VERSIONS_SHOWN = 100;

export async function findDocument(
    db: Db,
    organizationId: string,
    id: string,
): Promise<DocumentDetails | null> {
    if (!UUID.test(id)) return null;
    const [row]: (Omit<DocumentDetails, "here" | "issues" | "versions"> & { read: boolean })[] =
        await db.query(
            `SELECT d."id", d."title", d."kind", d."status", d."markdown", d."revision", d."messages", d."updatedAt",
                d."details",
                json_build_object('id', p."id", 'name', p."name", 'client', p."client") AS "project",
                p."archivedAt" IS NOT NULL AS "archived",
                EXISTS (SELECT 1 FROM "document_audit" a WHERE a."documentId" = d."id") AS "audited", ${PROJECT_PEOPLE} AS "people", d."reviewedRevision" IS NOT DISTINCT FROM d."revision" AS "read"
         FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         WHERE d."id" = $1 AND p."organizationId" = $2`,
            [id, organizationId],
        );
    if (!row) return null;
    const versions: DocumentVersion[] = await db.query(
        `SELECT v."id", v."savedAt", v."markdown", COALESCE((
             SELECT json_agg(json_build_object('name', u."name", 'email', u."email")
                             ORDER BY array_position(v."editorIds", u."id"))
             FROM "user" u WHERE u."id" = ANY(v."editorIds")), '[]') AS "people"
         FROM "document_version" v WHERE v."documentId" = $1
         ORDER BY v."savedAt" DESC, v."id" LIMIT ${VERSIONS_SHOWN}`,
        [id],
    );
    const { read, ...document } = row;
    const issues = await documentIssues(db, id);
    // An open editor follows a passage through edits, and one that was cut may come back with an undo: which issues
    // have lost theirs is only settled once the text has been read again.
    const text = read && issues.length ? readText(document.markdown) : null;
    return {
        ...document,
        here: [],
        issues: text ? issues.filter((issue) => stands(text, issue)) : issues,
        versions,
    };
}

/** An older version, and how many there are up to it; without an id, how many there are in all. */
export async function findVersion(
    db: Db,
    documentId: string,
    versionId?: string,
): Promise<{ markdown: string; savedAt: Date; number: number } | null> {
    if (versionId && !UUID.test(versionId)) return null;
    const [row]: { markdown: string; savedAt: Date; number: number }[] = await db.query(
        `SELECT v."markdown", v."savedAt", v."number" FROM (
             SELECT "id", "markdown", "savedAt", (row_number() OVER (ORDER BY "savedAt", "id"))::int AS "number"
             FROM "document_version" WHERE "documentId" = $1) v
         WHERE $2::uuid IS NULL OR v."id" = $2 ORDER BY v."number" DESC LIMIT 1`,
        [documentId, versionId ?? null],
    );
    return row ?? null;
}

/** The text of every document of the projects that aren't archived, and whether the review ever read it. */
export async function readTexts(
    db: Db,
    organizationId: string,
): Promise<{ id: string; markdown: string; reviewed: boolean }[]> {
    return db.query(
        `SELECT d."id", d."markdown", d."reviewedRevision" IS NOT NULL AS "reviewed"
         FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         WHERE p."organizationId" = $1 AND p."archivedAt" IS NULL`,
        [organizationId],
    );
}

export async function recentDocuments(
    db: Db,
    organizationId: string,
    limit: number,
): Promise<RecentDocument[]> {
    return db.query(
        `SELECT d."id", d."title", d."kind", d."status", d."updatedAt",
                json_build_object('id', p."id", 'name', p."name") AS "project",
                json_build_object('name', COALESCE(u."name", ''), 'email', COALESCE(u."email", '')) AS "editor"
         FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         LEFT JOIN "user" u ON u."id" = d."updatedById"
         WHERE p."organizationId" = $1 AND p."archivedAt" IS NULL ORDER BY d."updatedAt" DESC, d."id" LIMIT $2`,
        [organizationId, limit],
    );
}

/** What each column sorts by; `$7` and `$8` are the documents with open issues and how many each has. */
const SORTS: Record<DocumentColumn, string> = {
    title: `lower(d."title")`,
    project: `lower(p."name")`,
    status: `array_position(ARRAY['draft', 'review', 'approved'], d."status")`,
    issues: `COALESCE(($8::int[])[array_position($7::uuid[], d."id")], 0)`,
    edited: `d."updatedAt"`,
};

/** A page of the documents outside archived projects, and how many there are under the same filters. */
export async function documentPage(
    db: Db,
    organizationId: string,
    { search, status, kind, sort, order, cursor }: ListDocumentsInput,
    /** How many open issues each document has; those without any are left out. */
    issues: Map<string, number>,
    { userId, admin }: { userId: string; admin: boolean },
): Promise<{ entries: ListedDocument[]; next: number | null; total: number }> {
    const from = cursor ?? 0;
    const rows: (ListedDocument & { total: number })[] = await db.query(
        `SELECT d."id", d."title", d."kind", d."status", d."updatedAt",
                json_build_object('id', p."id", 'name', p."name") AS "project",
                json_build_object('name', COALESCE(u."name", ''), 'email', COALESCE(u."email", '')) AS "editor",
                ${SORTS.issues} AS "issues", ($9 OR p."createdById" IS NOT DISTINCT FROM $10) AS "canRemove",
                (count(*) OVER ())::int AS "total"
         FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         LEFT JOIN "user" u ON u."id" = d."updatedById"
         WHERE p."organizationId" = $1 AND p."archivedAt" IS NULL
           AND ($2::text IS NULL OR strpos(lower(d."title"), lower($2)) > 0 OR strpos(lower(p."name"), lower($2)) > 0)
           AND ($3::text IS NULL OR d."status" = $3) AND ($4::text IS NULL OR d."kind" = $4)
         ORDER BY ${SORTS[sort]} ${order === "asc" ? "ASC" : "DESC"}, d."updatedAt" DESC, d."id"
         LIMIT $5 OFFSET $6`,
        [
            organizationId,
            search || null,
            status ?? null,
            kind ?? null,
            DOCUMENTS_PAGE_SIZE + 1,
            from,
            [...issues.keys()],
            [...issues.values()],
            admin,
            userId,
        ],
    );
    return {
        entries: rows.slice(0, DOCUMENTS_PAGE_SIZE).map(({ total: _, ...document }) => document),
        next: rows.length > DOCUMENTS_PAGE_SIZE ? from + DOCUMENTS_PAGE_SIZE : null,
        total: rows[0]?.total ?? 0,
    };
}

/** Documents whose title holds `query`, outside archived projects: those of one project first, then the last edited. */
export async function searchDocuments(
    db: Db,
    organizationId: string,
    { query, projectId, limit }: { query: string; projectId?: string; limit: number },
): Promise<{ id: string; title: string; kind: DocumentKind; project: { id: string; name: string } }[]> {
    return db.query(
        `SELECT d."id", d."title", d."kind", json_build_object('id', p."id", 'name', p."name") AS "project"
         FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         WHERE p."organizationId" = $1 AND p."archivedAt" IS NULL AND strpos(lower(d."title"), lower($2)) > 0
         ORDER BY (p."id"::text = $3) DESC NULLS LAST, d."updatedAt" DESC, d."id" LIMIT $4`,
        [organizationId, query, projectId ?? null, limit],
    );
}

/** Every document outside archived projects, those of one project first, then the last edited. */
export const openDocuments = (
    db: Db,
    organizationId: string,
    projectId: string,
): Promise<(ProjectDocument & { project: { id: string; name: string } })[]> =>
    db.query(
        `SELECT d."id", d."title", d."kind", d."status", json_build_object('id', p."id", 'name', p."name") AS "project"
         FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         WHERE p."organizationId" = $1 AND p."archivedAt" IS NULL
         ORDER BY (p."id"::text = $2) DESC, d."updatedAt" DESC, d."id"`,
        [organizationId, projectId],
    );

/** Every document of the workspace with its text, the last edited first; `except` is left out. */
export async function documentTexts(
    db: Db,
    organizationId: string,
    except?: string,
): Promise<
    {
        id: string;
        title: string;
        kind: DocumentKind;
        markdown: string;
        project: { id: string; name: string };
    }[]
> {
    return db.query(
        `SELECT d."id", d."title", d."kind", d."markdown", json_build_object('id', p."id", 'name', p."name") AS "project"
         FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         WHERE p."organizationId" = $1 AND ($2::text IS NULL OR d."id"::text <> $2)
         ORDER BY d."updatedAt" DESC, d."id"`,
        [organizationId, except ?? null],
    );
}

/** The other documents of a project, with their text. */
export const projectTexts = async (db: Db, organizationId: string, projectId: string, except: string) =>
    (await documentTexts(db, organizationId, except))
        .filter(({ project }) => project.id === projectId)
        .map(({ id, title, kind, markdown }) => ({ id, title, kind, markdown }));

/** Changes whenever what `documentTexts` gives does. */
export async function textsVersion(db: Db, organizationId: string): Promise<string> {
    const [row]: { version: string }[] = await db.query(
        `SELECT md5(COALESCE(string_agg(concat_ws('/', d."id", d."revision", d."title", p."name"), ',' ORDER BY d."id"), ''))
             AS "version"
         FROM "document" d JOIN "project" p ON p."id" = d."projectId" WHERE p."organizationId" = $1`,
        [organizationId],
    );
    return row!.version;
}

export async function documentCounts(db: Db, organizationId: string) {
    const [counts]: [{ documents: number; approved: number; awaiting: number }] = await db.query(
        `SELECT count(*)::int AS "documents",
                count(*) FILTER (WHERE d."status" = 'approved')::int AS "approved",
                count(*) FILTER (WHERE d."status" = 'review')::int AS "awaiting"
         FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         WHERE p."organizationId" = $1 AND p."archivedAt" IS NULL`,
        [organizationId],
    );
    return counts;
}
