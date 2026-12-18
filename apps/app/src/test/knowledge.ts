import { KNOWLEDGE_AREAS, type KnowledgeEntry, type SourceDetails } from "@ouvrage/shared";
import { sampleSource, sampleSources } from "@ouvrage/shared/sample-sources";

const ENTRIES: KnowledgeEntry[] = [
    {
        id: "digital/hosting-data",
        area: "digital",
        title: "Where to host a system and its data",
        summary: "What to check before choosing where a system runs, and what to ask of whoever hosts it.",
        topics: ["hosting", "cloud"],
        kinds: ["cdc", "srs"],
        checked: "2026-12-18",
        confidence: "confirmed",
        sources: [
            { title: "Journal officiel, recherche par texte", url: "https://example.com/journal" },
            { title: "Guide to hosting requirements", url: "https://example.com/hosting" },
        ],
        markdown: `Decide where the data lives before comparing offers: it changes who may bid.

## What to ask the host

- Where each copy of the data is kept, **backups included**
- Who can read it, and how that is logged
- How it is handed back at the end of the contract

## In a requirements document

| Point | What to write |
| --- | --- |
| Place | The country, for production, backups and tests |
| Return | The format and the number of days |

Often forgotten: the copies that test environments hold.`,
    },
    {
        id: "building/soil-survey",
        area: "building",
        title: "Soil survey before the works",
        summary: "Who orders the survey, when, and what the bidders are given of it.",
        topics: ["soil", "survey"],
        kinds: ["cdc"],
        checked: "2026-11-30",
        confidence: "check",
        sources: [{ title: "Survey practice, a summary", url: "https://example.com/soil" }],
        markdown:
            "Order the survey before the call for tenders.\n\n## What bidders receive\n\nThe whole report, not its summary.",
    },
    {
        id: "craft/ambiguous-words",
        area: "craft",
        title: "Ambiguous words to avoid",
        summary:
            "Words such as “quick” or “suitable” that two readers understand differently, and what to write instead.",
        topics: ["wording"],
        kinds: [],
        checked: "2026-12-02",
        confidence: "secondary",
        sources: [{ title: "Writing requirements, a guide", url: "https://example.com/writing" }],
        markdown:
            "Put a number where an adjective stands.\n\n## Words to look for\n\nQuick, easy, modern, enough, if possible.",
    },
];

const PROJECTS = [
    { id: "kora", name: "Kora Hospital Network" },
    { id: "atlas", name: "Atlas Digital Bank" },
];

const MORE: SourceDetails[] = [
    ["src-reading", "Call for tenders, port of Oran", "Call for tenders Oran.pdf", "reading"],
    ["src-failed", "Scan of the 2019 contract", "scan-2019.jpg", "failed"],
    ["src-unread", "Price list", "prices.xlsx", "unread"],
].map(([id, title, name, status]) => ({
    id: id!,
    title: title!,
    file: {
        name: name!,
        mime: name!.endsWith("xlsx")
            ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            : "",
        size: 3_400_000,
    },
    summary: "",
    projects: id === "src-unread" ? [] : PROJECTS,
    status: status as SourceDetails["status"],
    addedBy: { name: "Amina Haddad", email: "amina@example.com" },
    createdAt: new Date(Date.now() - 240_000),
    updatedAt: new Date(),
    markdown: "",
}));

/** Answers the knowledge base's routes from memory; `library` is what the company has. */
export function knowledgeHandlers(library = [...MORE, ...sampleSources()]) {
    let sources = library;
    const tagged = (projectId: string) =>
        sources.filter(({ projects }) => projects.some(({ id }) => id === projectId));
    const listed = ({ markdown: _, ...source }: SourceDetails) => ({
        ...source,
        canChange: true,
        canRead: source.status === "failed",
        canTag: true,
    });
    const summary = ({ id, area, title, summary }: KnowledgeEntry) => ({ id, area, title, summary });
    const matching = <T extends { title: string; summary: string; markdown: string }>(
        items: T[],
        query: string,
    ) =>
        items.filter((item) =>
            `${item.title} ${item.summary} ${item.markdown}`.toLowerCase().includes(query.toLowerCase()),
        );
    const add = (
        source: Pick<SourceDetails, "title" | "file" | "status" | "markdown">,
        projectIds: string[],
    ) => {
        const id = crypto.randomUUID();
        const addedBy = { name: "Amina Haddad", email: "amina@example.com" };
        sources = [
            {
                id,
                projects: PROJECTS.filter((project) => projectIds.includes(project.id)),
                summary: "",
                addedBy,
                createdAt: new Date(),
                updatedAt: new Date(),
                ...source,
            },
            ...sources,
        ];
        return { id };
    };
    return {
        "knowledge.sources": (input: unknown) => {
            const { projectId } = input as { projectId?: string };
            const found = projectId ? tagged(projectId) : sources;
            const project = PROJECTS.find(({ id }) => id === projectId) ?? null;
            return { entries: found.map(listed), next: null, total: found.length, project };
        },
        "knowledge.entries": (input: unknown) => {
            const { area } = input as { area?: string };
            return {
                entries: ENTRIES.filter((entry) => !area || entry.area === area).map(summary),
                next: null,
                total: ENTRIES.length,
                counts: Object.fromEntries(
                    KNOWLEDGE_AREAS.map((item) => [
                        item,
                        ENTRIES.filter((entry) => entry.area === item).length,
                    ]),
                ),
            };
        },
        "knowledge.entry": (input: unknown) => {
            const found = ENTRIES.find(({ id }) => id === (input as { id: string }).id);
            if (!found) throw new Error("not found");
            return found;
        },
        "knowledge.source": (input: unknown) => {
            const { id } = input as { id: string };
            const given = sampleSource(id);
            const found = sources.find((source) => source.id === id) ?? given;
            if (!found) throw new Error("not found");
            return {
                ...listed(found),
                markdown: found.markdown,
                stored: found.file !== null,
            };
        },
        "knowledge.ofProject": (input: unknown) => ({
            others: sources.length - tagged((input as { projectId: string }).projectId).length,
            sources: tagged((input as { projectId: string }).projectId).map(listed),
        }),
        "knowledge.search": (input: unknown) => {
            const { query } = input as { query: string };
            return {
                company: matching(sources, query).map((source) => ({
                    item: listed(source),
                    section: "",
                    excerpt: source.summary,
                })),
                ouvrage: matching(ENTRIES, query).map((entry) => ({
                    item: summary(entry),
                    section: "",
                    excerpt: entry.summary,
                })),
            };
        },
        "files.createUpload": () => ({ key: "users/u1/a/b", url: "https://storage.example.com/b" }),
        "knowledge.addFile": (input: unknown) => {
            const { file, projectIds } = input as { file: { name: string }; projectIds: string[] };
            const { name } = file;
            return add(
                {
                    title: name.replace(/\.[^.]+$/, ""),
                    file: { name, mime: "application/pdf", size: 1000 },
                    status: "reading",
                    markdown: "",
                },
                projectIds,
            );
        },
        "knowledge.addNote": (input: unknown) => {
            const { title, markdown, projectIds } = input as Record<"title" | "markdown", string> & {
                projectIds: string[];
            };
            return add({ title, markdown, file: null, status: "ready" }, projectIds);
        },
        "knowledge.update": (input: unknown) => {
            const { id, ...change } = input as { id: string; title: string; markdown?: string };
            sources = sources.map((source) => (source.id === id ? { ...source, ...change } : source));
        },
        "knowledge.tag": (input: unknown) => {
            const { id, projectIds } = input as { id: string; projectIds: string[] };
            const projects = PROJECTS.filter((project) => projectIds.includes(project.id));
            sources = sources.map((source) => (source.id === id ? { ...source, projects } : source));
        },
        "knowledge.remove": (input: unknown) => {
            sources = sources.filter(({ id }) => id !== (input as { id: string }).id);
        },
        "knowledge.readAgain": (input: unknown) => {
            sources = sources.map((source) =>
                source.id === (input as { id: string }).id ? { ...source, status: "reading" } : source,
            );
        },
    };
}
