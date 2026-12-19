import type {
    AskAssistantInput,
    AssistantMessage,
    AssistantStep,
    DocumentDetails,
    DocumentVersion,
    EditState,
    ProposedEdit,
    ReviewIssue,
} from "./editor.js";
import { withDetail, type DetailId } from "./details.js";
import type { DocumentStatus } from "./documents.js";
import type { EditedDocument, Person } from "./projects.js";
import { SAMPLE_PROJECTS } from "./samples.js";
import { tagLink } from "./tags.js";

/** Made-up documents for what isn't built yet; `SAMPLE_PROJECTS` lists them. Only the one in Oran is complete. */

const NADIA: Person = { name: "Nadia Benali", email: "n.benali@example.com" };
const YANIS: Person = { name: "Yanis Tahar", email: "tahar.yanis@example.com" };
const KARIM: Person = { name: "Karim Meziane", email: "kmeziane@example.com" };

const MARKDOWN = `# Oran hospital construction

## 1. Purpose

Kora Health is building a 240-bed general hospital in Oran, on an 8-hectare site it owns in Bir El Djir. This document sets out what the contractor must design, build, equip and hand over. It forms part of the contract.

## 2. Scope

The contractor is responsible for the following works:

- Design studies, from the preliminary design to the as-built drawings
- Structural works for four buildings, 31,000 m² in total
- Electrical, medical gas, water and ventilation networks
- Operating theatres, imaging and intensive care units, fitted and tested
- Roads, parking for 400 vehicles and a helipad

Medical equipment listed in Annex B is bought by Kora Health and installed by the contractor. The contractor must work with experienced subcontractors.

## 3. Site and existing conditions

The site is flat and free of buildings. A soil survey was carried out in March 2026 and is attached as Annex A. Access is from the national road RN11. The contractor visits the site before bidding and may not claim later that it did not know its condition.

## 4. Technical requirements

### 4.1 Structure

The buildings follow the Algerian seismic rules for the zone. Operating theatres and intensive care must stay in service after an earthquake.

### 4.2 Energy

The hospital must keep running during a power cut. Backup generators start quickly and cover all critical areas.

### 4.3 Capacity

| Unit | Beds | Rooms |
| --- | --- | --- |
| Emergency | 30 | 18 |
| Intensive care | 24 | 24 |
| Surgery | 60 | 34 |
| Maternity | 46 | 28 |
| General medicine | 80 | 44 |

## 5. Schedule

Works start on 1 March 2027. The building is handed over within 30 months, and the hospital opens to patients on 1 June 2029. Works must be completed as soon as possible.

## 6. Price and payment

The price is firm. It is paid monthly, against progress approved by the site engineer, within 45 days of the invoice. An advance of 15% is paid on signature, against a bank guarantee of the same amount.

## 7. Acceptance

Provisional acceptance takes place once all tests are passed and all reservations are lifted. Final acceptance follows twelve months later.

## 8. Penalties

The contractor pays penalties if the works are late.

## 9. Confidentiality

Both parties keep confidential any information received during the contract. The contractor must work with experienced subcontractors.
`;

const ISSUES: Omit<ReviewIssue, "dismissed">[] = [
    {
        id: "i1",
        category: "ambiguity",
        quote: "Backup generators start quickly and cover all critical areas.",
        section: "4.2 Energy",
        summary: "“Start quickly” can't be tested",
        explanation:
            "Bidders will each assume another delay, and nobody can refuse a slow generator at acceptance.",
        suggestion:
            "Backup generators start within 10 seconds and cover operating theatres, intensive care and emergency for at least 72 hours.",
        against: null,
    },
    {
        id: "i2",
        category: "contradiction",
        quote: "the hospital opens to patients on 1 June 2029",
        section: "5. Schedule",
        summary: "It opens before the building is handed over",
        explanation: "30 months from 1 March 2027 end on 1 September 2029, three months after the opening.",
        suggestion: "the hospital opens to patients on 1 December 2029",
        against: {
            document: { id: "kora-network", title: "Network of 12 hospitals", kind: "brd" },
            section: "3.2 Openings",
            quote: "Oran opens in December 2029.",
        },
    },
    {
        id: "i3",
        category: "ambiguity",
        quote: "Works must be completed as soon as possible.",
        section: "5. Schedule",
        summary: "“As soon as possible” weakens the 30 months",
        explanation:
            "A court could read it as a goal instead of a deadline. The sentence before already says when.",
        suggestion: "The 30-month deadline is binding.",
        against: null,
    },
    {
        id: "i4",
        category: "missing",
        quote: "The contractor pays penalties if the works are late.",
        section: "8. Penalties",
        summary: "No rate and no limit for the penalties",
        explanation:
            "Without a rate the clause can't be applied. Public works contracts usually set a daily rate and a ceiling.",
        suggestion:
            "For each day of delay the contractor pays 1/3000 of the contract price. Penalties stop at 10% of that price, after which Kora Health may end the contract.",
        against: null,
    },
    {
        id: "i5",
        category: "repetition",
        quote: "The contractor must work with experienced subcontractors.",
        section: "9. Confidentiality",
        summary: "Already written in 2. Scope",
        explanation: "The same rule in two places can be changed in one and forgotten in the other.",
        suggestion: "",
        against: null,
    },
    {
        id: "i6",
        category: "missing",
        quote: null,
        section: "7. Acceptance",
        summary: "No warranty period for the building",
        explanation:
            "Cahiers des charges for construction in Algeria normally state the contractor's ten-year liability.",
        suggestion:
            "The contractor remains liable for ten years for defects that threaten the strength of the buildings.",
        against: null,
    },
];

const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR);

const without = (text: string, replacement = "") => MARKDOWN.replace(text, replacement);
const VERSIONS: [string, number, Person[], string][] = [
    [
        "v5",
        5,
        [NADIA, YANIS],
        without(" An advance of 15% is paid on signature, against a bank guarantee of the same amount."),
    ],
    [
        "v4",
        28,
        [YANIS],
        without("31,000 m²", "28,500 m²").replace(
            "parking for 400 vehicles and a helipad",
            "parking for 300 vehicles",
        ),
    ],
    ["v3", 52, [NADIA], without("240-bed", "200-bed").replace("| General medicine | 80 | 44 |\n", "")],
    ["v2", 99, [NADIA, KARIM], without("within 30 months", "within 36 months").replace(/## 9\.[\s\S]*/, "")],
    ["v1", 146, [NADIA], MARKDOWN.slice(0, MARKDOWN.indexOf("## 5."))],
];

type Script = {
    text: string;
    edits: Omit<ProposedEdit, "id" | "state">[];
    steps?: AssistantStep[];
};

const PENALTIES: Omit<ProposedEdit, "id" | "state"> = {
    section: "8. Penalties",
    before: "The contractor pays penalties if the works are late.",
    after: "For each day of delay the contractor pays 1/3000 of the contract price. Penalties stop at 10% of that price, after which Kora Health may end the contract.",
    issueId: "i4",
};

/** What the assistant answers to each request it suggests. */
const SCRIPTS: Record<string, Script> = {
    "Give every deadline a date": {
        text: "I replaced the open deadlines with dates and delays that can be checked. The works start on 1 March 2027, so 30 months end on 1 September 2029. The opening has to come after the handover: the network document says December.",
        edits: [
            {
                section: "4.2 Energy",
                before: "Backup generators start quickly and cover all critical areas.",
                after: "Backup generators start within 10 seconds and cover all critical areas for at least 72 hours.",
                issueId: "i1",
            },
            {
                section: "5. Schedule",
                before: "The building is handed over within 30 months, and the hospital opens to patients on 1 June 2029.",
                after: "The building is handed over by 1 September 2029, and the hospital opens to patients on 1 December 2029.",
                issueId: "i2",
            },
            {
                section: "5. Schedule",
                before: "Works must be completed as soon as possible.",
                after: "Both dates are binding.",
                issueId: "i3",
            },
            {
                section: "7. Acceptance",
                before: "Final acceptance follows twelve months later.",
                after: "Final acceptance follows twelve months after provisional acceptance, once the defects reported in that time are repaired.",
                issueId: null,
            },
        ],
    },
    "Write the penalties in full": {
        text: "The clause names penalties but no amount, so it can't be applied. I set a daily rate and a ceiling at the levels usual in public works contracts. Check both with your legal team.",
        edits: [PENALTIES],
        steps: [
            {
                id: "step-1",
                type: "search",
                query: "late penalties, rate and cap",
                found: [
                    {
                        title: "Penalties that hold",
                        href: tagLink({
                            type: "knowledge",
                            origin: "ouvrage",
                            id: "craft/penalties-that-hold",
                            title: "Penalties that hold",
                        }).href,
                    },
                ],
            },
        ],
    },
    "List the documents the bidder must supply": {
        text: "The document never says what a bid contains. I added a list at the end of the scope, with what public buyers in Algeria usually ask for.",
        edits: [
            {
                section: "2. Scope",
                before: "",
                after: "Each bid contains:\n\n- A declaration of candidacy and a declaration of probity\n- The technical offer, with the planning and the list of subcontractors\n- The financial offer, with the detailed price schedule\n- Proof of two comparable hospital projects in the last ten years",
                issueId: null,
            },
        ],
    },
    "Compare it with Network of 12 hospitals": {
        text: "The two documents agree on the site, the number of beds and the bank guarantee. They disagree once: the network document opens Oran in December 2029, and section 5 here says 1 June 2029. The building is only handed over in September 2029, so December is the date that works.",
        edits: [],
        steps: [
            {
                id: "step-1",
                type: "read",
                query: "Network of 12 hospitals",
                found: [{ title: "Network of 12 hospitals", href: "document:kora/kora-network" }],
            },
        ],
    },
};

/** For everything else it is asked: no model is connected to the samples. */
const UNSCRIPTED =
    "This is a sample answer: no model reads the sample documents. Try one of the suggested requests to see how changes are proposed.";

/** Closer wording for a passage picked by hand, where the review has nothing better. */
const TIGHTER: [RegExp, string][] = [
    [/\bmust\b/g, "shall"],
    [/\bis responsible for\b/g, "carries out, at its own cost and risk,"],
    [/\bare passed\b/g, "are passed and recorded in a signed report"],
    [/\bAccess is from\b/g, "Vehicles reach it from"],
    [/\bis flat and free of buildings\b/g, "is flat, fenced and free of buildings"],
];

/** The same, for a document a demo workspace wrote itself, which has no suggested requests. */
const UNSCRIPTED_DEMO = "This is a sample answer: in a demo workspace, no model reads the documents.";

/** What a demo workspace's assistant answers about a document of its own. */
export function demoAnswer(document: DocumentDetails, input: AskAssistantInput): Script {
    const reply = replyTo(document, input);
    if (reply.text === UNSCRIPTED || document.status === "approved")
        return { text: UNSCRIPTED_DEMO, edits: [] };
    return reply;
}

/** Puts an answer at the end of the text, as a demo's assistant does. */
export function demoAddition({ markdown }: DocumentDetails, prompt: string, answer: string): Script {
    const section = markdown
        .match(/^#{1,6} .+$/gm)
        ?.at(-1)
        ?.replace(/^#+ /, "");
    if (!section) return { text: UNSCRIPTED_DEMO, edits: [] };
    return {
        text: "I put your answer at the end of the last section. Move it where it belongs.",
        edits: [{ issueId: null, section, before: "", after: `${prompt} ${answer}` }],
    };
}

/** The assistant's answer; its edits are in `document` word for word. */
function replyTo(document: DocumentDetails, { text, quote, section }: AskAssistantInput): Script {
    const script = SCRIPTS[text];
    if (script && document.id === "kora-oran")
        return {
            ...script,
            edits: script.edits.filter(({ before }) => document.markdown.includes(before)),
        };
    if (!quote || !section) return { text: UNSCRIPTED, edits: [] };
    const issue = document.issues.find(
        (item) => item.quote && item.suggestion && (quote.includes(item.quote) || item.quote.includes(quote)),
    );
    if (issue)
        return {
            text: `${issue.explanation} I propose this wording instead.`,
            edits: [
                { section: issue.section, before: issue.quote!, after: issue.suggestion!, issueId: issue.id },
            ],
        };
    const after = TIGHTER.reduce((found, [pattern, closer]) => found.replace(pattern, closer), quote);
    if (after === quote) return { text: UNSCRIPTED, edits: [] };
    return {
        text: "I tightened the wording and kept the meaning.",
        edits: [{ section, before: quote, after, issueId: null }],
    };
}

/** Dated from now. */
export const sampleDocument = (): DocumentDetails => ({
    id: "kora-oran",
    title: "Oran hospital construction",
    kind: "cdc",
    status: "draft",
    project: { id: "kora", name: "Kora Hospital Network", client: "Kora Health" },
    details: {
        supervisor: "Atlas Engineering",
        buyer: "private",
        procedure: "tender",
        dueOn: "2027-01-15",
        reference: "KH-ORN-2026-014",
        signatory: "Samira Haddad",
    },
    people: [NADIA, YANIS, KARIM],
    here: [YANIS, NADIA],
    markdown: MARKDOWN,
    revision: 1,
    updatedAt: ago(0.4),
    issues: ISSUES.map((issue) => ({ ...issue, dismissed: false })),
    messages: [],
    suggestions: Object.keys(SCRIPTS),
    versions: VERSIONS.map(([id, hours, people, markdown]): DocumentVersion => ({
        id,
        savedAt: ago(hours),
        people,
        markdown,
    })),
});

const NETWORK = `# Network of 12 hospitals

## 1. Goal

Kora Health wants a hospital within an hour of every town it serves in the west of the country. It builds five, renovates seven, and runs them as one network.

## 2. Needs

- One patient record, readable in every hospital
- One purchasing department for medicines and equipment
- Ambulances sent from a single control room

## 3. Programme

### 3.1 Renovations

The seven existing hospitals are renovated one at a time, so that beds never close in two of them at once.

### 3.2 Openings

Tlemcen opens in March 2029. Oran opens in December 2029. The three others follow in 2031.
`;

const outlineOf = (title: string, project: string) => `# ${title}

## 1. Purpose

This document says what ${project} expects, who it is for and how the result is accepted.

## 2. Scope

The work covers the studies, the delivery and the training of the people who will use the result.

## 3. Acceptance

Each delivery is checked against this document before it is accepted.
`;

/** Any document that `SAMPLE_PROJECTS` lists. */
function openDocument(id: string): DocumentDetails | undefined {
    if (id === "kora-oran") return sampleDocument();
    const project = SAMPLE_PROJECTS.find(({ documents }) => documents.some((document) => document.id === id));
    if (!project) return;
    const found = project.documents.find((document) => document.id === id)!;
    const markdown = id === "kora-network" ? NETWORK : outlineOf(found.title, project.name);
    return {
        ...found,
        project: { id: project.id, name: project.name, client: project.client },
        details: {},
        people: project.people.slice(0, 3),
        here: [],
        markdown,
        revision: 1,
        updatedAt: ago(30),
        issues: [],
        messages: [],
        suggestions: [],
        versions: [{ id: "v1", savedAt: ago(30), people: project.people.slice(0, 1), markdown }],
    };
}

/**
 * The sample documents with what one workspace does to them, kept in memory. Each method returns undefined for
 * a document or a version that doesn't exist.
 */
export function sampleDocumentStore(opened = openDocument) {
    const documents = new Map<string, DocumentDetails>();
    const written: string[] = [];
    let made = 0;
    function get(id: string) {
        const document = documents.get(id) ?? opened(id);
        if (document) documents.set(id, document);
        return document;
    }
    function change(id: string, patch: (document: DocumentDetails) => Partial<DocumentDetails>) {
        const document = get(id);
        if (!document) return;
        const changed = { ...document, ...patch(document) };
        documents.set(id, changed);
        return changed;
    }
    return {
        get,
        /** Only if it was opened before. */
        opened: (id: string) => documents.get(id),
        add(document: DocumentDetails) {
            documents.set(document.id, document);
            written.unshift(document.id);
            return document;
        },
        /** Those that were added to a project, the newest first. */
        added: (projectId: string): EditedDocument[] =>
            written
                .map((id) => documents.get(id)!)
                .filter(({ project }) => project.id === projectId)
                .map(({ id, title, kind, status, updatedAt }) => ({ id, title, kind, status, updatedAt })),
        save: (id: string, markdown: string) =>
            change(id, ({ revision }) => ({ markdown, revision: revision + 1, updatedAt: new Date() })),
        dismissIssue: (id: string, issueId: string, dismissed: boolean) =>
            change(id, ({ issues }) => ({
                issues: issues.map((issue) => (issue.id === issueId ? { ...issue, dismissed } : issue)),
            })),
        settleEdits: (id: string, edits: string[], state: EditState) =>
            change(id, ({ messages }) => ({
                messages: messages.map((message) => ({
                    ...message,
                    edits: message.edits.map((edit) => (edits.includes(edit.id) ? { ...edit, state } : edit)),
                })),
            })),
        setStatus: (id: string, status: DocumentStatus) => change(id, () => ({ status })),
        rename: (id: string, title: string) => change(id, () => ({ title })),
        setDetail: (id: string, field: DetailId, value: string) =>
            change(id, ({ details }) => ({ details: withDetail(details, field, value) })),
        /** The text it replaces is kept as a version of its own. */
        restore(id: string, versionId: string, by: Person) {
            const version = get(id)?.versions.find((item) => item.id === versionId);
            if (!version) return;
            return change(id, ({ markdown, revision, versions }) => ({
                markdown: version.markdown,
                revision: revision + 1,
                updatedAt: new Date(),
                versions: [
                    { id: `restored-${++made}`, savedAt: new Date(), people: [by], markdown },
                    ...versions,
                ],
            }));
        },
        ask(input: AskAssistantInput): AssistantMessage | undefined {
            const document = get(input.id);
            if (!document) return;
            const { text, edits, steps } = replyTo(document, input);
            const turn = ++made;
            const answer: AssistantMessage = {
                id: `a${turn}`,
                from: "assistant",
                text,
                quote: null,
                edits: edits.map((edit, index) => ({ ...edit, id: `a${turn}-${index}`, state: "pending" })),
                ...(steps && { steps }),
            };
            const asked: AssistantMessage = {
                id: `p${turn}`,
                from: "person",
                text: input.text,
                quote: input.quote,
                edits: [],
                ...(input.files?.length && {
                    files: input.files.map(({ name }) => ({ name, href: null })),
                }),
            };
            change(input.id, ({ messages }) => ({ messages: [...messages, asked, answer] }));
            return answer;
        },
    };
}
export type SampleDocumentStore = ReturnType<typeof sampleDocumentStore>;

/** An answer as it would arrive, a few words at a time. */
export const inPieces = (text: string) => text.match(/(?:\S+\s*){1,3}/g) ?? [];
