import {
    PROJECT_STATUSES,
    RECENT_PROJECTS,
    type CreateProjectInput,
    type Project,
    type ProjectStatus,
} from "@ouvrage/shared";
import { sampleDocuments, sampleProject, SAMPLE_OVERVIEW, SAMPLE_PROJECTS } from "@ouvrage/shared/samples";

/** Answers the project and overview routes from memory, `pageSize` at a time, for stories and tests. */
export function projectHandlers(initial = SAMPLE_PROJECTS, pageSize = 24) {
    let projects = initial;
    return {
        "projects.list": (input: unknown) => {
            const { status, running, search, cursor } = input as {
                running?: boolean;
                status?: ProjectStatus;
                search?: string;
                cursor?: string | null;
            };
            const found = projects.filter(({ name, client }) =>
                `${name}\n${client}`.toLowerCase().includes(search?.toLowerCase() ?? ""),
            );
            const listed = found.filter(
                (project) =>
                    (!status || project.status === status) && !(running && project.status === "complete"),
            );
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
            const { id } = input as { id: string };
            const found = projects.find((project) => project.id === id);
            if (!found) throw new Error("not found");
            const me = { name: "Amina Haddad", email: "amina@example.com" };
            return sampleProject(id, me) ?? { brief: "", tasks: [], ...found };
        },
        "projects.create": (input: unknown) => {
            const { name, client } = input as CreateProjectInput;
            const created: Project = {
                id: crypto.randomUUID(),
                name,
                client,
                documents: [],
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
