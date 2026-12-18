import { searchEntries } from "@ouvrage/knowledge";
import { searchTagsSchema, TAGS_SHOWN, type Person, type Tag } from "@ouvrage/shared";
import { searchDocuments } from "../store/documents.js";
import { searchMembers } from "../store/organizations.js";
import { librarySources } from "../store/sources.js";
import { projectPage } from "../store/projects.js";
import { organizationProcedure, router } from "../trpc.js";

const documentTag = ({
    id,
    title,
    kind,
    project,
}: Omit<Extract<Tag, { type: "document" }>, "type">): Tag => ({
    type: "document",
    id,
    title,
    kind,
    project,
});

export const tagsRouter = router({
    /** Who or what can be tagged in a text, the likeliest first. */
    search: organizationProcedure
        .input(searchTagsSchema)
        .query(async ({ ctx, input: { kind, query, projectId, locale } }): Promise<Tag[]> => {
            const { db, organizationId, samples } = ctx;
            const needle = query.toLowerCase();
            const { name, email } = ctx.session.user;
            if (kind === "people") {
                const sample = projectId ? (samples.project(projectId, { name, email })?.people ?? []) : [];
                const found: Person[] = [
                    ...sample.filter((person) => person.name.toLowerCase().includes(needle)),
                    ...(await searchMembers(db, organizationId, query, TAGS_SHOWN)),
                ];
                return found
                    .filter(
                        (person, index) => found.findIndex((item) => item.email === person.email) === index,
                    )
                    .slice(0, TAGS_SHOWN)
                    .map((person) => ({ type: "person", ...person }));
            }
            const [stored, projects, sources] = await Promise.all([
                searchDocuments(db, organizationId, { query, projectId, limit: TAGS_SHOWN }),
                projectPage(db, organizationId, { search: query, limit: TAGS_SHOWN }),
                librarySources(db, organizationId),
            ]);
            const documents = [
                ...stored,
                ...samples
                    .projects()
                    .flatMap(({ id, name, documents }) =>
                        [...samples.written(organizationId, id), ...documents]
                            .filter(({ title }) => title.toLowerCase().includes(needle))
                            .map((document) => ({ ...document, project: { id, name } })),
                    ),
            ];
            const here = documents.filter(({ project }) => project.id === projectId);
            const elsewhere = documents.filter(({ project }) => project.id !== projectId);
            const named = [
                ...projects.entries,
                ...samples.projects().filter((project) => project.name.toLowerCase().includes(needle)),
            ].map(({ id, name, client }): Tag => ({ type: "project", id, name, client }));
            const known: Tag[] = [
                ...[...sources, ...samples.sources()]
                    .filter(({ title }) => title.toLowerCase().includes(needle))
                    .map(({ id, title }) => ({ type: "knowledge", origin: "company", id, title }) as const),
                ...searchEntries(locale, query, TAGS_SHOWN / 2, { perText: 1, typing: true }).map(
                    ({ of: { entry } }) =>
                        ({ type: "knowledge", origin: "ouvrage", id: entry.id, title: entry.title }) as const,
                ),
            ];
            return [
                ...here.map(documentTag),
                ...named.slice(0, TAGS_SHOWN / 2),
                ...elsewhere.slice(0, TAGS_SHOWN / 2).map(documentTag),
                ...known,
                ...elsewhere.slice(TAGS_SHOWN / 2).map(documentTag),
                ...named.slice(TAGS_SHOWN / 2),
            ].slice(0, TAGS_SHOWN);
        }),
});
