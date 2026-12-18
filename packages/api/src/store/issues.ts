import type { FoundIssue } from "@ouvrage/agent";
import type {
    DocumentKind,
    DocumentStatus,
    Issue,
    Person,
    ReviewCategory,
    ReviewIssue,
} from "@ouvrage/shared";
import { openIn, type Reconciled } from "../issues.js";
import type { Db } from "./db.js";
import { UUID } from "./projects.js";

const ISSUE = `json_build_object('id', i."id", 'category', i."category", 'quote', i."quote", 'section', i."section",
    'summary', i."summary", 'explanation', i."explanation", 'suggestion', i."suggestion", 'against', i."against",
    'dismissed', i."dismissed")`;

/** Everything the review ever found in a document, open or not. */
export async function documentIssues(db: Db, documentId: string): Promise<ReviewIssue[]> {
    const rows: { issue: ReviewIssue }[] = await db.query(
        `SELECT ${ISSUE} AS "issue" FROM "document_issue" i WHERE i."documentId" = $1 ORDER BY i."createdAt", i."id"`,
        [documentId],
    );
    return rows.map(({ issue }) => issue);
}

/** The most pressing first; documents waiting for approval come before that. */
const PRESSING: ReviewCategory[] = ["contradiction", "missing", "ambiguity", "repetition"];

/**
 * The open issues of one project, or of all those of a workspace that aren't archived, or that are; `owner` is who
 * edited the document last.
 */
export async function openIssues(
    db: Db,
    organizationId: string,
    { projectId, archived = false }: { projectId?: string; archived?: boolean } = {},
): Promise<Issue[]> {
    const rows: {
        id: string;
        title: string;
        kind: DocumentKind;
        status: DocumentStatus;
        markdown: string;
        project: Issue["project"];
        owner: Person;
        issues: ReviewIssue[];
    }[] = await db.query(
        `SELECT d."id", d."title", d."kind", d."status", d."markdown",
                json_build_object('id', p."id", 'name', p."name") AS "project",
                json_build_object('name', COALESCE(u."name", ''), 'email', COALESCE(u."email", '')) AS "owner",
                (SELECT json_agg(${ISSUE} ORDER BY i."createdAt", i."id") FROM "document_issue" i
                 WHERE i."documentId" = d."id" AND NOT i."dismissed") AS "issues"
         FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         LEFT JOIN "user" u ON u."id" = COALESCE(d."updatedById", p."createdById")
         WHERE p."organizationId" = $1
           AND CASE WHEN $2::uuid IS NULL THEN (p."archivedAt" IS NOT NULL) = $3 ELSE p."id" = $2 END
           AND EXISTS (SELECT 1 FROM "document_issue" i WHERE i."documentId" = d."id" AND NOT i."dismissed")
         ORDER BY (d."status" = 'review') DESC, d."updatedAt" DESC, d."id"`,
        [organizationId, projectId ?? null, archived],
    );
    const urgency = (status: DocumentStatus, category: ReviewCategory) =>
        (status === "review" ? 0 : PRESSING.length) + PRESSING.indexOf(category);
    return rows
        .flatMap(({ id, title, kind, status, markdown, project, owner, issues }) =>
            openIn(markdown, issues).map((issue) => ({
                urgency: urgency(status, issue.category),
                issue: {
                    id: issue.id,
                    category: issue.category,
                    summary: issue.summary,
                    section: issue.section,
                    document: { id, title, kind },
                    project,
                    owner,
                },
            })),
        )
        .sort((a, b) => a.urgency - b.urgency)
        .map(({ issue }) => issue);
}

export async function issuesCaught(db: Db, organizationId: string): Promise<number> {
    const [row]: { caught: number }[] = await db.query(
        `SELECT count(*)::int AS "caught" FROM "document_issue" i JOIN "document" d ON d."id" = i."documentId"
         JOIN "project" p ON p."id" = d."projectId" WHERE p."organizationId" = $1`,
        [organizationId],
    );
    return row!.caught;
}

const values = ({ category, quote, section, summary, explanation, suggestion, against }: FoundIssue) => [
    category,
    quote,
    section,
    summary,
    explanation,
    suggestion,
    against && JSON.stringify(against),
];

export async function storeIssues(tx: Db, documentId: string, { added, changed, gone }: Reconciled) {
    for (const issue of added)
        await tx.query(
            `INSERT INTO "document_issue" ("documentId", "category", "quote", "section", "summary", "explanation",
                                           "suggestion", "against") VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [documentId, ...values(issue)],
        );
    for (const { id, issue } of changed)
        await tx.query(
            `UPDATE "document_issue" SET "category" = $2, "quote" = $3, "section" = $4, "summary" = $5,
                 "explanation" = $6, "suggestion" = $7, "against" = $8 WHERE "id" = $1`,
            [id, ...values(issue)],
        );
    if (gone.length) await tx.query(`DELETE FROM "document_issue" WHERE "id" = ANY($1)`, [gone]);
}

/** False when there is no such document. An issue the review has dropped meanwhile needs nothing more. */
export async function setIssueDismissed(
    db: Db,
    organizationId: string,
    { id, issueId, dismissed }: { id: string; issueId: string; dismissed: boolean },
): Promise<boolean> {
    if (!UUID.test(id) || !UUID.test(issueId)) return false;
    const found = await db.query(
        `SELECT 1 FROM "document" d JOIN "project" p ON p."id" = d."projectId"
         WHERE d."id" = $1 AND p."organizationId" = $2`,
        [id, organizationId],
    );
    if (!found.length) return false;
    await db.query(`UPDATE "document_issue" SET "dismissed" = $3 WHERE "id" = $1 AND "documentId" = $2`, [
        issueId,
        id,
        dismissed,
    ]);
    return true;
}
