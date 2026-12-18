import { setTimeout } from "node:timers/promises";
import { TRPCError } from "@trpc/server";
import type { GivenFile } from "@ouvrage/agent";
import { entry } from "@ouvrage/knowledge";
import {
    SOURCE_TITLE_MAX,
    type Answer,
    type Attachment,
    type KnowledgeRef,
    type Locale,
    type Question,
} from "@ouvrage/shared";
import { logger } from "../logger.js";
import { checkUpload, readSource, sourcesChanged } from "../reading.js";
import { findSource, insertSource, projectSources, sourceText } from "../store/sources.js";
import { filesIn, type GivenUpload, type State } from "./state.js";
import type { Desk } from "./stored.js";

/** Refuses a file the caller didn't upload. */
export const checkFiles = (
    { storage, userId }: Pick<Desk, "storage" | "userId">,
    files: Attachment[],
): Promise<GivenUpload[]> =>
    Promise.all(
        files.map(async ({ key, name }) => {
            if (!key) throw new TRPCError({ code: "BAD_REQUEST", message: "The file wasn't uploaded." });
            return { ...(await checkUpload({ storage, userId }, { key, name })), by: userId };
        }),
    );

/** Those of an answer the interview doesn't know yet; whoever gives them has to have uploaded them. */
export function checkAnswerFiles(
    desk: Pick<Desk, "storage" | "userId">,
    state: State | undefined,
    question: Question,
    answer: Answer | null,
) {
    const known = new Set([...(state?.files ?? []), ...(state?.reading ?? [])].map(({ key }) => key));
    return checkFiles(
        desk,
        filesIn(question, answer).filter(({ key }) => !key || !known.has(key)),
    );
}

/** The source tagged with the project that holds the same bytes, whatever it is called. */
async function twinOf({ db, storage, organizationId }: Desk, projectId: string, { key, size }: GivenUpload) {
    const alike = (await projectSources(db, organizationId, projectId)).filter(
        ({ file }) => file?.size === size,
    );
    let bytes: Uint8Array | undefined;
    for (const { id } of alike) {
        const source = await findSource(db, organizationId, id);
        if (!source?.key) continue;
        if (source.key === key) return source;
        bytes ??= await storage.get(key);
        if (Buffer.compare(bytes, await storage.get(source.key)) === 0) return source;
    }
    return null;
}

const LOOK_EVERY_MS = 1000;
const WAIT_AT_MOST_MS = 10 * 60_000;

/** Waits for a file someone else is having read. */
async function haveRead({ db, organizationId }: Desk, id: string) {
    for (const until = Date.now() + WAIT_AT_MOST_MS; Date.now() < until; await setTimeout(LOOK_EVERY_MS)) {
        const source = await findSource(db, organizationId, id);
        if (source?.status !== "reading") return source?.status === "ready";
    }
    return false;
}

/**
 * Has files read as sources of the project and answers with the source of each, by key, or null for one that couldn't
 * be. The same bytes are never read twice.
 */
export async function readUploads(
    desk: Desk,
    projectId: string,
    files: GivenUpload[],
    locale: Locale,
): Promise<Map<string, string | null>> {
    const { db, organizationId } = desk;
    const outcomes: Promise<[string, string | null]>[] = [];
    // Begun one after the other, so that two copies given at once find each other.
    for (const { by, ...file } of files) {
        const begin = async (): Promise<() => Promise<string | null>> => {
            const twin = await twinOf(desk, projectId, { by, ...file });
            if (twin?.status === "ready") return async () => twin.id;
            if (twin?.status === "reading")
                return async () => ((await haveRead(desk, twin.id)) ? twin.id : null);
            const id =
                twin?.id ??
                (await insertSource(db, {
                    organizationId,
                    createdById: by,
                    projectIds: [projectId],
                    title: file.name.slice(0, SOURCE_TITLE_MAX),
                    file,
                    status: "reading",
                    markdown: "",
                }));
            if (!twin) await sourcesChanged(db, organizationId);
            return async () => ((await readSource(desk, id, locale)) ? id : null);
        };
        const failed = (error: unknown) => {
            logger.error("interview: a file could not be read", { error });
            return null;
        };
        const read = await begin().catch(failed);
        outcomes.push((read?.().catch(failed) ?? Promise.resolve(null)).then((id) => [file.key, id]));
    }
    return new Map(await Promise.all(outcomes));
}

/**
 * What an entry of the knowledge base says. `found` is what the interview keeps of it: nothing for one of Ouvrage's,
 * which the agent always has at hand.
 */
export async function entryText(
    desk: Desk,
    { origin, id }: KnowledgeRef,
    locale: Locale,
): Promise<{ given: GivenFile[]; found: State["files"] }> {
    if (origin === "ouvrage") {
        const own = entry(locale, id);
        if (!own) throw new TRPCError({ code: "NOT_FOUND" });
        return { given: [{ name: own.title, markdown: own.markdown }], found: [] };
    }
    const source = await findSource(desk.db, desk.organizationId, id);
    if (!source) throw new TRPCError({ code: "NOT_FOUND" });
    const found = [{ key: source.key ?? `note/${id}`, name: source.title, source: id, answers: null }];
    const given = await textsOf(desk, found);
    return { given, found: given.length ? found : [] };
}

/** What was read in them. One removed since is left out. */
export async function textsOf(
    { db, organizationId }: Desk,
    files: { source: string; name: string }[],
): Promise<GivenFile[]> {
    const once = new Map(files.map((file) => [file.source, file]));
    const texts = await Promise.all(
        [...once.values()].map(async ({ source, name }) => {
            const found = await sourceText(db, organizationId, source);
            return found && { name, markdown: found.markdown };
        }),
    );
    return texts.filter((text) => text !== null);
}
