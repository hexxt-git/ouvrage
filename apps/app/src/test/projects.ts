import {
    PROJECT_STATUSES,
    RECENT_PROJECTS,
    type CreateProjectInput,
    type Project,
    type ProjectStatus,
} from "@ouvrage/shared";
import { sampleDocuments, SAMPLE_OVERVIEW, SAMPLE_PROJECTS } from "@ouvrage/shared/samples";

/** Answers the project and overview routes from memory, `pageSize` at a time, for stories and tests. */
export function projectHandlers(initial = SAMPLE_PROJECTS, pageSize = 24) {
    let projects = initial;
    return {
        "projects.list": (input: unknown) => {
            const { status, search, cursor } = input as {
                status?: ProjectStatus;
                search?: string;
                cursor?: string | null;
            };
            const found = projects.filter(({ name, client }) =>
                `${name}\n${client}`.toLowerCase().includes(search?.toLowerCase() ?? ""),
            );
            const listed = found.filter((project) => !status || project.status === status);
            const from = cursor ? listed.findIndex(({ id }) => id === cursor) + 1 : 0;
            const entries = listed.slice(from, from + pageSize);
            return {
                entries,
                next: from + pageSize < listed.length ? entries.at(-1)!.id : null,
                counts: Object.fromEntries(
                    PROJECT_STATUSES.map((item) => [
                        item,
                        found.filter((project) => project.status === item).length,
                    ]),
                ),
                total: projects.length,
            };
        },
        "projects.recent": () => projects.slice(0, RECENT_PROJECTS).map(({ id, name }) => ({ id, name })),
        "projects.get": (input: unknown) => {
            const found = projects.find(({ id }) => id === (input as { id: string }).id);
            if (!found) throw new Error("not found");
            return { brief: "", ...found };
        },
        "projects.create": (input: unknown) => {
            const { name, client, kinds } = input as CreateProjectInput;
            const created: Project = {
                id: crypto.randomUUID(),
                name,
                client,
                documents: kinds.map((kind) => ({ id: kind, title: null, kind, status: "planned" })),
                status: "notStarted",
                issues: 0,
                people: [{ name: "Amina Haddad", email: "amina@example.com" }],
            };
            projects = [created, ...projects];
            return { id: created.id, name };
        },
        "documents.recent": () => sampleDocuments(),
        "overview.get": () => SAMPLE_OVERVIEW,
    };
}
