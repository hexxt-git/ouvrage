import type { Library, LibraryDocument, Passage } from "@ouvrage/agent";
import { entry, excerptOf, index, search, searchEntries, type Text } from "@ouvrage/knowledge";
import {
    tagLink,
    tagTarget,
    type Found,
    type KnowledgeEntrySummary,
    type KnowledgeOrigin,
    type Locale,
    type SourceDetails,
} from "@ouvrage/shared";
import type { Db } from "./store/db.js";
import { documentTexts, findDocument, openDocuments, textsVersion } from "./store/documents.js";
import {
    librarySources,
    libraryVersion,
    sourceText,
    sourceTexts,
    type ListedSource,
} from "./store/sources.js";

const FOUND_MAX = 8;

/** `documentId` is null for a source of the knowledge base. */
type Own = Text & { documentId: string | null; projectIds: string[] };
/** How much more a match counts when it is about the project at hand. */
const HERE = 1.25;

type Readable = Pick<SourceDetails, "id" | "title" | "summary" | "markdown" | "projects">;

const sourceToSearch = ({ id, title, summary, markdown, projects }: Readable) => ({
    keywords: projects.map(({ name }) => name),
    href: tagLink({ type: "knowledge", origin: "company", id, title }).href,
    title,
    markdown: summary ? `${summary}\n\n${markdown}` : markdown,
});

type LibraryIndex = ReturnType<typeof index<Text & { id: string }>>;
/** The libraries searched last, for the next letter typed. `version` is that of `libraryVersion`. */
const indexes = new Map<string, { version: string; made: LibraryIndex }>();
const INDEXES_MAX = 5;

async function libraryIndex(db: Db, organizationId: string): Promise<LibraryIndex> {
    const version = await libraryVersion(db, organizationId);
    const known = indexes.get(organizationId);
    indexes.delete(organizationId);
    const made =
        known?.version === version
            ? known.made
            : index(
                  (await sourceTexts(db, organizationId)).map((source) => ({
                      ...sourceToSearch(source),
                      id: source.id,
                  })),
              );
    indexes.set(organizationId, { version, made });
    if (indexes.size > INDEXES_MAX) indexes.delete(indexes.keys().next().value!);
    return made;
}

/** The same with the workspace's documents, for the agent. */
const owns = new Map<string, { version: string; made: ReturnType<typeof index<Own>> }>();

async function ownIndex(db: Db, organizationId: string) {
    const version = (
        await Promise.all([libraryVersion(db, organizationId), textsVersion(db, organizationId)])
    ).join("/");
    const known = owns.get(organizationId);
    owns.delete(organizationId);
    let made = known?.version === version ? known.made : undefined;
    if (!made) {
        const [sources, documents] = await Promise.all([
            sourceTexts(db, organizationId),
            documentTexts(db, organizationId),
        ]);
        made = index<Own>([
            ...sources.map((source) => ({
                ...sourceToSearch(source),
                documentId: null,
                projectIds: source.projectIds,
            })),
            ...documents.map(({ id, title, kind, markdown, project }) => ({
                href: tagLink({ type: "document", id, title, kind, project }).href,
                title,
                markdown,
                keywords: [project.name],
                documentId: id,
                projectIds: [project.id],
            })),
        ]);
    }
    owns.set(organizationId, { version, made });
    if (owns.size > INDEXES_MAX) owns.delete(owns.keys().next().value!);
    return made;
}

const SHOWN_MAX = 40;
const WEAKEST = 0.2;

/** Leaves out what only shares a common word with the query. */
const worthShowing = <M extends { score: number }>(matches: M[]) =>
    matches.filter(({ score }) => score >= matches[0]!.score * WEAKEST);

/**
 * What the knowledge base holds on a query, as someone types it: the company's library, with `samples` when it has
 * some, and Ouvrage's entries. A file that isn't read yet is found by its name.
 */
export async function searchKnowledge(
    { db, organizationId, samples }: { db: Db; organizationId: string; samples: SourceDetails[] },
    locale: Locale,
    query: string,
): Promise<{ company: Found<ListedSource>[]; ouvrage: Found<KnowledgeEntrySummary>[] }> {
    const options = { perText: 1, typing: true, limit: SHOWN_MAX };
    const [listed, indexed] = await Promise.all([
        librarySources(db, organizationId),
        libraryIndex(db, organizationId),
    ]);
    const sources = [
        ...listed,
        ...samples.map((sample) => ({ ...sample, createdById: null, projectIds: [] })),
    ];
    const sampled = index(samples.map((sample) => ({ ...sourceToSearch(sample), id: sample.id })));
    const matches = [
        ...worthShowing(search(indexed, query, options)),
        ...worthShowing(search(sampled, query, options)),
    ];
    const needle = query.toLowerCase();
    const named = ({ title, file }: ListedSource) =>
        `${title}\n${file?.name ?? ""}`.toLowerCase().includes(needle);
    const read = matches.flatMap(({ of, section, text }) => {
        const item = sources.find(({ id }) => id === of.id);
        return item ? [{ item, section, excerpt: excerptOf(text, query) }] : [];
    });
    const byName = sources
        .filter((item) => named(item) && !read.some((match) => match.item.id === item.id))
        .map((item) => ({ item, section: "", excerpt: item.summary }));
    const company = [
        ...read.filter(({ item }) => named(item)),
        ...byName,
        ...read.filter(({ item }) => !named(item)),
    ];
    return {
        company: company.slice(0, SHOWN_MAX),
        ouvrage: worthShowing(searchEntries(locale, query, SHOWN_MAX, options)).map(
            ({ of: { entry }, section, text }) => ({
                item: { id: entry.id, area: entry.area, title: entry.title, summary: entry.summary },
                section,
                excerpt: excerptOf(text, query),
            }),
        ),
    };
}

/**
 * What the agent can look things up in for one project: Ouvrage's entries, the company's knowledge base, and every
 * other document of the workspace. What is about the project comes a little before the rest. `except` is the document being worked on.
 */
export function libraryFor(
    db: Db,
    {
        organizationId,
        projectId,
        locale,
        except,
    }: {
        organizationId: string;
        projectId: string;
        locale: Locale;
        except?: string;
    },
): Library {
    /** One run asks many times; what it looks in hardly changes meanwhile. */
    let indexed: ReturnType<typeof ownIndex> | undefined;
    return {
        async search(query) {
            indexed ??= ownIndex(db, organizationId);
            const here = ({ projectIds }: Own) => projectIds.includes(projectId);
            const originOf = (of: Own): Passage["origin"] =>
                of.documentId === null ? "company" : here(of) ? "project" : "workspace";
            const passages = [
                // One document has many passages: those of the one at hand must not crowd out the others.
                ...search(await indexed, query, { limit: FOUND_MAX * 4 })
                    .filter(({ of }) => !except || of.documentId !== except)
                    .map(({ of, score, ...match }) => ({
                        ...match,
                        score: here(of) ? score * HERE : score,
                        href: of.href,
                        title: of.title,
                        origin: originOf(of),
                    }))
                    .sort((one, other) => other.score - one.score),
                ...searchEntries(locale, query, FOUND_MAX).map(({ of, ...match }) => ({
                    ...match,
                    href: of.href,
                    title: of.title,
                    origin: "ouvrage" satisfies KnowledgeOrigin as Passage["origin"],
                })),
            ];
            // Scores of the two indexes can't be compared, so each gives its best in turn.
            const turns = [
                passages.filter(({ origin }) => origin !== "ouvrage"),
                passages.filter(({ origin }) => origin === "ouvrage"),
            ];
            return Array.from({ length: FOUND_MAX }, (_, turn) => turns.map((list) => list[turn]))
                .flat()
                .filter((passage) => passage !== undefined)
                .slice(0, FOUND_MAX)
                .map(({ score: _, ...passage }) => passage);
        },
        documents: async () =>
            (await openDocuments(db, organizationId, projectId))
                .filter(({ id }) => id !== except)
                .map((document): LibraryDocument => ({
                    ...document,
                    href: tagLink({ type: "document", ...document }).href,
                    here: document.project.id === projectId,
                })),
        async read(href) {
            const target = tagTarget(href);
            if (target?.type === "knowledge" && target.origin === "ouvrage") {
                const found = entry(locale, target.id);
                return found && { href, title: found.title, markdown: found.markdown };
            }
            if (target?.type === "knowledge") {
                const found = await sourceText(db, organizationId, target.id);
                return found && { href, ...found };
            }
            if (target?.type === "document") {
                const found = await findDocument(db, organizationId, target.id);
                return found && { href, title: found.title, markdown: found.markdown };
            }
            return null;
        },
    };
}
