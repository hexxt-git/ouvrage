import type { DocumentKind, DocumentStatus, ProjectDocument, RecentDocument } from "./documents.js";
import type { Issue, IssueCategory, OverviewData } from "./overview.js";
import { projectStatus, type Person, type Project } from "./projects.js";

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
    ["f1", "missing", "No penalty clause for late delivery", "kora-platform", "§ 7.2", NADIA],
    ["f2", "ambiguity", "“Fast dashboards” has no measurable target", "kora-dashboards", "§ 3.4", YANIS],
    ["f3", "repetition", "Sign-in requirements are written twice", "atlas-accounts", "§ 2.3", KARIM],
    ["f4", "ambiguity", "“The team” could mean the agency or the client", "kora-platform", "§ 1.5", YANIS],
    ["f5", "missing", "No acceptance criteria for offline mode", "atlas-offline", "§ 4.6", SARA],
    ["f6", "ambiguity", "“Recent data” doesn't say how recent", "kora-dashboards", "§ 5.1", NADIA],
    ["f7", "repetition", "The scope is described again in the summary", "kora-reports", "§ 3.1", NADIA],
    ["f8", "missing", "No hosting location given for customer data", "atlas-accounts", "§ 6.3", LEILA],
];

function project(
    id: string,
    name: string,
    client: string,
    people: Person[],
    outline: [key: string, title: string | null, kind: DocumentKind, status: DocumentStatus][],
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
        "Atlas Mobile App",
        "Atlas Labs",
        [SARA, KARIM, LEILA],
        [
            ["app", "Mobile app", "prd", "approved"],
            ["accounts", "Sign-in and accounts", "srs", "approved"],
            ["offline", "Offline mode", "prd", "review"],
            ["alerts", "Notifications", "frd", "draft"],
        ],
    ),
    project(
        "northwind",
        "Northwind Rebrand",
        "Northwind Co.",
        [NADIA, YANIS],
        [
            ["scope", "Brand scope", "tdr", "review"],
            ["case", "Business case", "brd", "draft"],
            ["brief", null, "cdc", "planned"],
        ],
    ),
    project(
        "helio",
        "Helio Landing Page",
        "Helio Energy",
        [SARA, KARIM, LEILA],
        [
            ["launch", "Launch page", "prd", "approved"],
            ["hosting", "Hosting", "srs", "approved"],
        ],
    ),
    project(
        "kora",
        "Kora Analytics Dashboard",
        "Kora",
        [NADIA, YANIS],
        [
            ["needs", "Reporting needs", "brd", "approved"],
            ["reports", "Scheduled reports", "prd", "review"],
            ["platform", "Analytics platform", "cdc", "draft"],
            ["dashboards", "Dashboards", "frd", "draft"],
            ["pipeline", null, "srs", "planned"],
        ],
    ),
    project(
        "sahara",
        "Sahara Logistics Portal",
        "Sahara Group",
        [SARA, KARIM, LEILA],
        [
            ["fleet", null, "cdc", "planned"],
            ["customs", null, "frd", "planned"],
            ["driver", null, "srs", "planned"],
        ],
    ),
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

/** Dated from now, so they always read as recent. */
export const sampleDocuments = (): RecentDocument[] =>
    (
        [
            ["kora-platform", NADIA, 0.4],
            ["atlas-offline", SARA, 2],
            ["kora-dashboards", YANIS, 5],
            ["northwind-scope", NADIA, 9],
            ["helio-launch", KARIM, 26],
            ["atlas-alerts", LEILA, 31],
            ["northwind-case", YANIS, 52],
            ["atlas-accounts", KARIM, 75],
            ["helio-hosting", LEILA, 98],
            ["kora-reports", NADIA, 121],
        ] as const
    ).map(([id, editor, hours]) => ({
        ...documentOf(id),
        editor,
        updatedAt: new Date(Date.now() - hours * HOUR),
    }));
