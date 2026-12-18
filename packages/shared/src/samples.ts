import type { DocumentKind, DocumentStatus, ProjectDocument, RecentDocument } from "./documents.js";
import type { Issue, IssueCategory, OverviewData } from "./overview.js";
import {
    projectStatus,
    type Person,
    type Project,
    type ProjectDetails,
    type ProjectTask,
} from "./projects.js";

/**
 * Made-up work for what isn't built yet (documents, AI findings). The API serves it outside production, and
 * the app's tests and stories answer with it; the app itself never imports it.
 */

const SARA: Person = { name: "Sara Amrani", email: "samrani@example.com" };
const KARIM: Person = { name: "Karim Meziane", email: "kmeziane@example.com" };
const LEILA: Person = { name: "Leïla Rahmani", email: "lrahmani@example.com" };
const NADIA: Person = { name: "Nadia Benali", email: "n.benali@example.com" };
const YANIS: Person = { name: "Yanis Tahar", email: "tahar.yanis@example.com" };

/** Each with the document it is in, whose id starts with its project's. */
const FINDINGS: [string, IssueCategory, string, string, string, Person][] = [
    ["f1", "missing", "No penalty clause for late handover of the building", "kora-oran", "§ 7.2", NADIA],
    ["f2", "ambiguity", "“Rapid dispatch” has no target time", "kora-dispatch", "§ 3.4", YANIS],
    ["f3", "repetition", "The disaster recovery plan is written twice", "atlas-core", "§ 2.3", KARIM],
    ["f4", "ambiguity", "“The contractor” could mean either of two companies", "kora-oran", "§ 1.5", YANIS],
    ["f5", "missing", "No acceptance tests for transfers between banks", "atlas-payments", "§ 4.6", SARA],
    ["f6", "ambiguity", "“Nearby ambulances” doesn't say how near", "kora-dispatch", "§ 5.1", NADIA],
    ["f7", "repetition", "The list of hospitals appears in two sections", "kora-records", "§ 3.1", NADIA],
    ["f8", "missing", "No hosting location given for customer data", "atlas-core", "§ 6.3", LEILA],
];

function project(
    id: string,
    name: string,
    client: string,
    people: Person[],
    outline: [key: string, title: string, kind: DocumentKind, status: DocumentStatus][],
): Project {
    const documents = outline.map(([key, title, kind, status]): ProjectDocument => ({
        id: `${id}-${key}`,
        title,
        kind,
        status,
    }));
    const issues = FINDINGS.filter(([, , , document]) => document.startsWith(`${id}-`)).length;
    return { id, name, client, people, documents, issues, status: projectStatus(documents, issues) };
}

export const SAMPLE_PROJECTS: Project[] = [
    project(
        "atlas",
        "Atlas Digital Bank",
        "Atlas Bank",
        [SARA, KARIM, LEILA],
        [
            ["app", "Mobile banking app", "prd", "approved"],
            ["core", "Core banking platform", "srs", "approved"],
            ["payments", "Payments platform", "prd", "review"],
            ["fraud", "Fraud detection system", "frd", "draft"],
        ],
    ),
    project(
        "northwind",
        "Northwind Headquarters",
        "Northwind Co.",
        [NADIA, YANIS],
        [
            ["tower", "Office tower purchase", "tdr", "review"],
            ["move", "Relocation of 1,200 staff", "brd", "draft"],
        ],
    ),
    project(
        "helio",
        "Helio Solar Plant",
        "Helio Energy",
        [SARA, KARIM, LEILA],
        [
            ["plant", "200 MW plant construction", "cdc", "approved"],
            ["grid", "Grid control system", "srs", "approved"],
        ],
    ),
    project(
        "kora",
        "Kora Hospital Network",
        "Kora Health",
        [NADIA, YANIS, SARA, KARIM, LEILA],
        [
            ["network", "Network of 12 hospitals", "brd", "approved"],
            ["records", "Patient records system", "prd", "review"],
            ["oran", "Oran hospital construction", "cdc", "draft"],
            ["dispatch", "Ambulance dispatch system", "frd", "draft"],
        ],
    ),
    project("sahara", "Sahara Fleet of 500 Trucks", "Sahara Group", [SARA, KARIM, LEILA], []),
];

const DOCUMENTS = SAMPLE_PROJECTS.flatMap(({ id, name, documents }) =>
    documents.map((document) => ({ ...document, project: { id, name } })),
);
const documentOf = (id: string) => DOCUMENTS.find((document) => document.id === id)!;
const countOf = (status: DocumentStatus) => DOCUMENTS.filter((document) => document.status === status).length;

export const SAMPLE_OVERVIEW: OverviewData = {
    health: { score: 86, change: 12 },
    caught: 128,
    approved: countOf("approved"),
    documents: DOCUMENTS.length,
    requirements: 1246,
    awaiting: countOf("review"),
    issues: FINDINGS.map(([id, category, summary, documentId, section, owner]): Issue => {
        const { project, title, kind } = documentOf(documentId);
        return { id, category, summary, section, owner, project, document: { id: documentId, title, kind } };
    }),
};

const HOUR = 3_600_000;

/** The project as `me` sees it. Its tasks follow from its documents' statuses and findings. */
export function sampleProject(id: string, me: Person): ProjectDetails | undefined {
    const project = SAMPLE_PROJECTS.find((item) => item.id === id);
    if (!project) return;
    const { documents, people } = project;
    const tasks: ProjectTask[] = [];
    const add = (task: Pick<ProjectTask, "type" | "list" | "person" | "document"> & Partial<ProjectTask>) =>
        tasks.push({
            id: `${id}-t${tasks.length}`,
            count: 0,
            summary: "",
            at: new Date(Date.now() - (3 + tasks.length * 11) * HOUR),
            ...task,
        });
    documents
        .filter(({ status }) => status === "draft")
        .forEach((document, index) =>
            add({
                type: "answer",
                list: index ? "others" : "mine",
                person: index ? people.at(-1)! : me,
                document,
                count: index ? 2 : 5,
            }),
        );
    for (const document of documents.filter(({ status }) => status === "review"))
        add({ type: "review", list: "mine", person: me, document });
    FINDINGS.filter(([, , , document]) => document.startsWith(`${id}-`)).forEach(
        ([, , summary, documentId, , owner], index) =>
            add({
                type: "fix",
                list: index ? "others" : "mine",
                person: index ? owner : me,
                document: documentOf(documentId),
                summary,
            }),
    );
    for (const document of documents.filter(({ status }) => status === "approved")) {
        add({ type: "review", list: "done", person: people[0]!, document });
        add({ type: "answer", list: "done", person: people.at(-1)!, document, count: 12 });
    }
    const edited = editedDocuments().filter((document) => document.project.id === id);
    return { ...project, documents: edited, brief: "", tasks, archivedAt: null };
}

export const sampleDocuments = (limit = 10) => editedDocuments().slice(0, limit);

/** All of them, the last edited first. Dated from now, so they always read as recent. */
const editedDocuments = (): RecentDocument[] =>
    (
        [
            ["kora-oran", NADIA, 0.4],
            ["atlas-payments", SARA, 2],
            ["kora-dispatch", YANIS, 5],
            ["northwind-tower", NADIA, 9],
            ["helio-plant", KARIM, 26],
            ["atlas-fraud", LEILA, 31],
            ["northwind-move", YANIS, 52],
            ["atlas-core", KARIM, 75],
            ["helio-grid", LEILA, 98],
            ["kora-records", NADIA, 121],
            ["atlas-app", SARA, 146],
            ["kora-network", KARIM, 170],
        ] as const
    ).map(([id, editor, hours]) => ({
        ...documentOf(id),
        editor,
        updatedAt: new Date(Date.now() - hours * HOUR),
    }));
