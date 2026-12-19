import { setTimeout } from "node:timers/promises";
import { TRPCError } from "@trpc/server";
import { UnreadableFileError } from "@ouvrage/agent";
import { AUDITED_KINDS, type FileRole, type ImportedDocument, type Locale } from "@ouvrage/shared";
import { runAgent } from "./agent-runs.js";
import { auditInBackground } from "./auditing.js";
import { storeDocument } from "./interview/document.js";
import type { Desk } from "./interview/stored.js";
import { logger } from "./logger.js";
import { checkUpload, inTurn } from "./reading.js";
import { scheduleReview, wakeReviewer } from "./review.js";
import { insertAudit } from "./store/audits.js";

/** Less than the proxy in front of the server waits for an answer. */
const WAIT_MS = 45_000;
const IMPORT_AT_MOST_MS = 15 * 60_000;
/** How long an outcome is kept for whoever asks again because the answer was lost on its way. */
const KEPT_MS = 10 * 60_000;

/** A server that stops loses these: the app asks again and the file is read again. */
const underWay = new Map<string, Promise<ImportedDocument>>();

type ImportContext = Pick<Desk, "db" | "agent" | "storage" | "organizationId" | "userId" | "session">;

const SORT_AT_MOST_MS = 40_000;

/** What files given together are; `unsure` when they differ or one can't be told, so that the person is asked. */
export async function sortFiles(
    ctx: ImportContext,
    files: { key: string; name: string }[],
    said: string,
    locale: Locale,
): Promise<FileRole> {
    const uploads = await Promise.all(files.map((file) => checkUpload(ctx, file)));
    const roles = await Promise.all(
        uploads.map(({ key, name, mime }) =>
            inTurn(async () => {
                const bytes = await ctx.storage.get(key);
                return runAgent(ctx, "sortFile", (agent, options) =>
                    agent.sortFile(
                        { name, mime, bytes, locale, said },
                        { ...options, signal: AbortSignal.timeout(SORT_AT_MOST_MS) },
                    ),
                );
            }).catch((error: unknown): FileRole => {
                logger.error("agent: a file could not be sorted", { error });
                return "unsure";
            }),
        ),
    );
    return roles.every((role) => role === roles[0]) ? roles[0]! : "unsure";
}

async function read(
    ctx: ImportContext,
    projectId: string,
    file: Awaited<ReturnType<typeof checkUpload>>,
    locale: Locale,
): Promise<ImportedDocument> {
    const { key, name, mime } = file;
    const { incomplete, ...document } = await inTurn(async () => {
        const bytes = await ctx.storage.get(key);
        return runAgent(ctx, "importFile", (agent, options) =>
            agent.importFile(
                { name, mime, bytes, locale },
                { ...options, signal: AbortSignal.timeout(IMPORT_AT_MOST_MS) },
            ),
        );
    });
    const { kind, markdown } = document;
    const { id, title, audit } = await ctx.db.transaction(async (tx) => {
        const stored = await storeDocument(tx, ctx, projectId, document);
        await scheduleReview(tx, stored.id, { soon: true });
        const audit = AUDITED_KINDS.includes(kind)
            ? await insertAudit(tx, {
                  ...file,
                  organizationId: ctx.organizationId,
                  documentId: stored.id,
                  createdById: ctx.userId,
                  markdown,
                  incomplete,
              })
            : null;
        return { ...stored, audit };
    });
    if (audit) auditInBackground(ctx, { id: audit, documentId: id, markdown }, locale);
    wakeReviewer();
    return { id, title, incomplete };
}

/**
 * Makes a document of a file as it stands, and has it audited when the rules are about its kind. Reading it can take longer than a request may: null then, and asking again
 * with the same file waits for the same document. It is made even if nobody asks again.
 */
export async function importDocument(
    ctx: ImportContext,
    projectId: string,
    file: { key: string; name: string },
    locale: Locale,
): Promise<ImportedDocument | null> {
    const upload = await checkUpload(ctx, file);
    const id = [ctx.organizationId, projectId, file.key].join(" ");
    let made = underWay.get(id);
    if (!made) {
        made = read(ctx, projectId, upload, locale);
        underWay.set(id, made);
        const forget = async () => {
            await setTimeout(KEPT_MS, undefined, { ref: false });
            underWay.delete(id);
        };
        made.then(forget, forget);
    }
    try {
        return await Promise.race([made, setTimeout(WAIT_MS, null, { ref: false })]);
    } catch (error) {
        // Told once: the next time it is tried again.
        underWay.delete(id);
        if (error instanceof TRPCError) throw error;
        logger.error("agent: a document could not be imported", { error });
        throw new TRPCError(
            error instanceof UnreadableFileError
                ? { code: "UNPROCESSABLE_CONTENT", message: "The file couldn't be read." }
                : { code: "INTERNAL_SERVER_ERROR", message: "The agent failed." },
        );
    }
}
