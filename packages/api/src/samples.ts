import { randomUUID } from "node:crypto";
import type {
    DocumentDetails,
    DocumentKind,
    EditedDocument,
    ListedDocument,
    OverviewData,
    Person,
    Project,
    ProjectDetails,
    RecentDocument,
    SourceDetails,
} from "@ouvrage/shared";
import { sampleSource, sampleSources } from "@ouvrage/shared/sample-sources";
import { sampleDocumentStore, type SampleDocumentStore } from "@ouvrage/shared/sample-document";
import { sampleInterview, type InterviewState, type SampleInterview } from "@ouvrage/shared/sample-interview";
import { sampleDocuments, sampleProject, SAMPLE_OVERVIEW, SAMPLE_PROJECTS } from "@ouvrage/shared/samples";

/** What each workspace did to its sample documents, until the server restarts. */
const stores = new Map<string, SampleDocumentStore>();
/** The sample projects each workspace archived, and when, until the server restarts. */
const archives = new Map<string, Map<string, Date>>();
/** What each workspace changed of its sample projects, until the server restarts. */
const changes = new Map<string, Map<string, ProjectChange>>();
type ProjectChange = Partial<Pick<ProjectDetails, "name" | "client" | "brief" | "people">>;

/** What a demo workspace shows on top of its own data: sample projects and scripted answers. Any other gets nothing. */
export const samplesFor = (demo: boolean, organizationId: string) => {
    const archivedAt = (id: string) => archives.get(organizationId)?.get(id) ?? null;
    const changeOf = (id: string) => changes.get(organizationId)?.get(id);
    /** What an overview or a list shows of a project, with the name it has now. */
    const named = <Item extends { project: { id: string; name: string } }>(item: Item): Item => ({
        ...item,
        project: { ...item.project, name: changeOf(item.project.id)?.name ?? item.project.name },
    });
    /** Titles are changed in the store, which the lists of samples don't come from. */
    const titled = <Item extends { id: string; title: string }>(item: Item): Item => ({
        ...item,
        title: (stores.get(organizationId)?.opened(item.id) ?? item).title,
    });
    return {
        documentStore(): SampleDocumentStore | undefined {
            if (!demo) return;
            const store = stores.get(organizationId) ?? sampleDocumentStore();
            stores.set(organizationId, store);
            return store;
        },
        document(id: string): DocumentDetails | undefined {
            const found = this.documentStore()?.get(id);
            const people = found && changeOf(found.project.id)?.people;
            return (
                found && {
                    ...named(found),
                    ...(people && { people }),
                    archived: archivedAt(found.project.id) !== null,
                }
            );
        },
        projects: (archived = false): Project[] =>
            demo
                ? SAMPLE_PROJECTS.filter(({ id }) => (archivedAt(id) !== null) === archived).map(
                      (project) => ({
                          ...project,
                          ...changeOf(project.id),
                      }),
                  )
                : [],
        project(id: string, me: Person): ProjectDetails | undefined {
            const found = demo ? sampleProject(id, me) : undefined;
            const at = archivedAt(id);
            return (
                found && {
                    ...found,
                    ...changeOf(id),
                    documents: found.documents.map(titled),
                    archivedAt: at,
                    ...(at && { tasks: [] }),
                }
            );
        },
        /** False when it is none of them. */
        change(id: string, change: ProjectChange): boolean {
            if (!demo || !SAMPLE_PROJECTS.some((project) => project.id === id)) return false;
            const own = changes.get(organizationId) ?? new Map<string, ProjectChange>();
            changes.set(organizationId, own);
            own.set(id, { ...own.get(id), ...change });
            return true;
        },
        /** False when it is none of them. */
        archive(id: string, archived: boolean): boolean {
            if (!demo || !SAMPLE_PROJECTS.some((project) => project.id === id)) return false;
            const own = archives.get(organizationId) ?? new Map<string, Date>();
            archives.set(organizationId, own);
            if (!archived) own.delete(id);
            else if (!own.has(id)) own.set(id, new Date());
            return true;
        },
        documents: (limit?: number): RecentDocument[] =>
            demo
                ? sampleDocuments(limit)
                      .filter(({ project }) => !archivedAt(project.id))
                      .map(named)
                      .map(titled)
                : [],
        /** All of them as their list shows them, those `me` had written included. */
        listed(me: Person): ListedDocument[] {
            const found = SAMPLE_OVERVIEW.issues;
            const written = this.projects().flatMap(({ id, name }) =>
                this.written(id).map((document) => ({
                    ...titled(document),
                    project: { id, name },
                    editor: me,
                })),
            );
            return [...written, ...this.documents(Infinity)].map((document) => ({
                ...document,
                issues: found.filter((issue) => issue.document.id === document.id).length,
                canRemove: false,
            }));
        },
        overview: (): OverviewData | null =>
            demo
                ? {
                      ...SAMPLE_OVERVIEW,
                      issues: SAMPLE_OVERVIEW.issues
                          .filter(({ project }) => !archivedAt(project.id))
                          .map(named),
                  }
                : null,
        sources: (): SourceDetails[] => (demo ? sampleSources() : []),
        source: (id: string) => (demo ? sampleSource(id) : undefined),

        /** The script that asks the questions, where `state` left it. */
        interview: (project: ProjectDetails, state?: InterviewState): SampleInterview | undefined =>
            demo ? sampleInterview(project, "en", 0, state) : undefined,

        /** What finished interviews turned into, the newest first. */
        written: (projectId: string): EditedDocument[] =>
            (demo && stores.get(organizationId)?.added(projectId)) || [],
        addDocument(
            project: ProjectDetails,
            { title, kind, markdown }: { title: string; kind: DocumentKind; markdown: string },
        ): DocumentDetails | undefined {
            return this.documentStore()?.add({
                id: randomUUID(),
                title,
                kind,
                status: "draft",
                project: { id: project.id, name: project.name },
                people: project.people,
                here: [],
                markdown,
                revision: 1,
                updatedAt: new Date(),
                issues: [],
                messages: [],
                suggestions: [],
                versions: [],
            });
        },
    };
};
export type Samples = ReturnType<typeof samplesFor>;
