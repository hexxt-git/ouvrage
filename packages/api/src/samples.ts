import { randomUUID } from "node:crypto";
import type {
    DocumentDetails,
    DocumentKind,
    EditedDocument,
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

/** What a demo workspace shows on top of its own data: sample projects and scripted answers. Any other gets nothing. */
export const samplesFor = (demo: boolean) => ({
    documentStore(organizationId: string): SampleDocumentStore | undefined {
        if (!demo) return;
        const store = stores.get(organizationId) ?? sampleDocumentStore();
        stores.set(organizationId, store);
        return store;
    },
    projects: (): Project[] => (demo ? SAMPLE_PROJECTS : []),
    project: (id: string, me: Person): ProjectDetails | undefined =>
        demo ? sampleProject(id, me) : undefined,
    documents: (): RecentDocument[] => (demo ? sampleDocuments() : []),
    overview: (): OverviewData | null => (demo ? SAMPLE_OVERVIEW : null),
    sources: (): SourceDetails[] => (demo ? sampleSources() : []),
    source: (id: string) => (demo ? sampleSource(id) : undefined),

    /** The script that asks the questions, where `state` left it. */
    interview: (project: ProjectDetails, state?: InterviewState): SampleInterview | undefined =>
        demo ? sampleInterview(project, "en", 0, state) : undefined,

    /** What finished interviews turned into, the newest first. */
    written: (organizationId: string, projectId: string): EditedDocument[] =>
        (demo && stores.get(organizationId)?.added(projectId)) || [],
    addDocument(
        organizationId: string,
        project: ProjectDetails,
        { title, kind, markdown }: { title: string; kind: DocumentKind; markdown: string },
    ): DocumentDetails | undefined {
        return this.documentStore(organizationId)?.add({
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
});
export type Samples = ReturnType<typeof samplesFor>;
