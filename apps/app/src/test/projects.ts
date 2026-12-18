import {
    PROJECT_STATUSES,
    RECENT_PROJECTS,
    type CreateProjectInput,
    type ListDocumentsInput,
    type ListedInterview,
    type Project,
    type ProjectDetails,
    type ProjectStatus,
} from "@ouvrage/shared";
import { sampleDocuments, sampleProject, SAMPLE_OVERVIEW, SAMPLE_PROJECTS } from "@ouvrage/shared/samples";

/** Answers the project and overview routes from memory, `pageSize` at a time, for stories and tests. */
export function projectHandlers(initial = SAMPLE_PROJECTS, pageSize = 24) {
    let projects = initial;
    const away = new Map<string, Date>();
    const changes = new Map<string, Partial<ProjectDetails>>();
    return {
        "projects.list": (input: unknown) => {
            const { status, running, archived, search, cursor } = input as {
                running?: boolean;
                archived?: boolean;
                status?: ProjectStatus;
                search?: string;
                cursor?: string | null;
            };
            const matching = projects.filter(({ name, client }) =>
                `${name}\n${client}`.toLowerCase().includes(search?.toLowerCase() ?? ""),
            );
            const found = matching.filter(({ id }) => !away.has(id));
            const listed = (archived ? matching.filter(({ id }) => away.has(id)) : found).filter(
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
                archived: matching.length - found.length,
                total: projects.length - away.size,
            };
        },
        "projects.update": (input: unknown) => {
            const { id, ...details } = input as { id: string } & Partial<ProjectDetails>;
            changes.set(id, { ...changes.get(id), ...details });
            projects = projects.map((project) => (project.id === id ? { ...project, ...details } : project));
        },
        "projects.setPeople": (input: unknown) => {
            const { id, add, remove } = input as { id: string; add: string[]; remove: string[] };
            const { people } = { ...projects.find((project) => project.id === id)!, ...changes.get(id) };
            const next = [
                ...people.filter(({ email }) => !remove.includes(email)),
                ...add.map((email) => ({ name: email, email })),
            ];
            changes.set(id, { ...changes.get(id), people: next });
        },
        "projects.remove": (input: unknown) => {
            projects = projects.filter(({ id }) => id !== (input as { id: string }).id);
        },
        "projects.archive": (input: unknown) => {
            const { id, archived } = input as { id: string; archived: boolean };
            if (archived) away.set(id, new Date());
            else away.delete(id);
        },
        "projects.recent": () =>
            projects
                .filter(({ id }) => !away.has(id))
                .slice(0, RECENT_PROJECTS)
                .map(({ id, name }) => ({ id, name })),
        "projects.get": (input: unknown) => {
            const { id } = input as { id: string };
            const found = projects.find((project) => project.id === id);
            if (!found) throw new Error("not found");
            const me = { name: "Amina Haddad", email: "amina@example.com" };
            const archivedAt = away.get(id) ?? null;
            return {
                ...(sampleProject(id, me) ?? { brief: "", tasks: [], ...found }),
                canRemove: true,
                ...changes.get(id),
                archivedAt,
            };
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
        "interviews.open": (): ListedInterview[] => [],
        "documents.recent": () => sampleDocuments(),
        "documents.list": (input: unknown) => {
            const { search = "", status, kind, sort, order } = input as ListDocumentsInput;
            const issuesOf = (id: string) =>
                SAMPLE_OVERVIEW.issues.filter(({ document }) => document.id === id).length;
            const entries = sampleDocuments(Infinity)
                .filter(
                    (document) =>
                        (!status || document.status === status) &&
                        (!kind || document.kind === kind) &&
                        `${document.title}\n${document.project.name}`
                            .toLowerCase()
                            .includes(search.toLowerCase()),
                )
                .map((document) => ({ ...document, issues: issuesOf(document.id), canRemove: true }));
            const keyOf = (document: (typeof entries)[number]) =>
                ({
                    title: document.title,
                    project: document.project.name,
                    status: document.status,
                    issues: document.issues,
                    edited: document.updatedAt.getTime(),
                })[sort];
            entries.sort((a, b) => {
                const [one, other] = [keyOf(a), keyOf(b)];
                return (one < other ? -1 : one > other ? 1 : 0) * (order === "asc" ? 1 : -1);
            });
            return { entries, next: null, total: entries.length };
        },
        "overview.get": () => SAMPLE_OVERVIEW,
    };
}
