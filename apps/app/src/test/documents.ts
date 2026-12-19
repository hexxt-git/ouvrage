import type {
    AskAssistantInput,
    AssistantEvent,
    DetailId,
    Answer,
    DocumentDetails,
    DocumentQuestion,
    DocumentRef,
    DocumentStatus,
    EditState,
} from "@ouvrage/shared";
import { inPieces, sampleDocument, sampleDocumentStore } from "@ouvrage/shared/sample-document";

const ME = { name: "Amina Haddad", email: "amina@example.com" };

/** Answers the document routes from memory; the assistant writes a piece every `pace` milliseconds. */
export function documentHandlers({
    change,
    pace = 40,
    questions = [],
}: {
    /** Starts from a document in another state. */
    change?: (document: DocumentDetails) => DocumentDetails;
    pace?: number;
    /** What is still to be found out for the document. */
    questions?: DocumentQuestion[];
} = {}) {
    const store = sampleDocumentStore();
    const changed = new Set<string>();
    const found = <T>(answer: T | undefined): T => {
        if (!answer) throw new Error("not found");
        return answer;
    };
    let listed = questions;
    const settle = (input: unknown, patch: (own: DocumentQuestion) => DocumentQuestion | null) => {
        const { questionId } = input as { questionId: string };
        listed = listed.flatMap((own) => (own.question.id === questionId ? (patch(own) ?? []) : own));
        return listed;
    };
    return {
        "questions.list": () => listed,
        "questions.keep": (input: unknown) => {
            const { value, source } = input as { value: unknown; source: string | null };
            return settle(input, (own) => ({ ...own, typed: { value, source } }));
        },
        "questions.answer": (input: unknown) => {
            const { answer } = input as { answer: Answer };
            return settle(input, (own) => ({ ...own, status: "answered", answer, typed: null }));
        },
        "questions.send": (input: unknown) => {
            const { emails } = input as { emails: string[] };
            const { people } = found(store.get("kora-oran"));
            const to = people.filter(({ email }) => emails.includes(email));
            return settle(input, (own) => ({ ...own, status: "waiting", to }));
        },
        "questions.drop": (input: unknown) => settle(input, () => null),
        "questions.look": () => ({ answer: { text: "48 hours", value: "48 hours" } }),
        "documents.get": (input: unknown) => {
            const { id } = input as { id: string };
            const document = found(store.get(id));
            if (change && !changed.has(id)) Object.assign(document, change(document));
            changed.add(id);
            return store.get(id);
        },
        "documents.save": (input: unknown) => {
            const { id, markdown } = input as { id: string; markdown: string };
            const { revision, updatedAt } = found(store.save(id, markdown));
            return { saved: true, markdown, revision, updatedAt };
        },
        // Storybook's server keeps what is put there.
        "documents.addImage": (input: unknown) => {
            const { extension } = input as { extension: string };
            const address = `/api/images/${crypto.randomUUID()}/${crypto.randomUUID()}.${extension}`;
            return { address, url: address };
        },
        "documents.check": (input: unknown) => {
            found(store.get((input as { id: string }).id)).review = "reading";
        },
        "documents.dismissIssue": (input: unknown) => {
            const { id, issueId, dismissed } = input as { id: string; issueId: string; dismissed: boolean };
            store.dismissIssue(id, issueId, dismissed);
        },
        "documents.settleEdits": (input: unknown) => {
            const { id, edits, state } = input as { id: string; edits: string[]; state: EditState };
            store.settleEdits(id, edits, state);
        },
        "documents.settleAction": () => {},
        "documents.setStatus": (input: unknown) => {
            const { id, status } = input as { id: string; status: DocumentStatus };
            store.setStatus(id, status);
            return { status };
        },
        "documents.rename": (input: unknown) => {
            const { id, title } = input as { id: string; title: string };
            store.rename(id, title);
        },
        "documents.setDetail": (input: unknown) => {
            const { id, field, value } = input as { id: string; field: DetailId; value: string };
            store.setDetail(id, field, value);
        },
        "documents.remove": () => {},
        "documents.restore": (input: unknown) => {
            const { id, versionId } = input as { id: string; versionId: string };
            return found(store.restore(id, versionId, ME));
        },
        "documents.export": (input: unknown) => {
            const { id, format } = input as { id: string; format: string };
            const { title } = found(store.get(id));
            return { name: `${title}.${format}`, url: "data:text/plain,sample" };
        },
        "documents.ask": async function* (input: unknown): AsyncGenerator<AssistantEvent> {
            const message = found(store.ask(input as AskAssistantInput));
            const wait = (times: number) => new Promise((resolve) => setTimeout(resolve, pace * times));
            for (const step of message.steps ?? []) {
                yield { type: "step", step: { ...step, found: null } };
                await wait(20);
                yield { type: "step", step };
            }
            for (const edit of message.edits) {
                await wait(10);
                yield { type: "edit", edit };
            }
            for (const text of inPieces(message.text)) {
                await wait(1);
                yield { type: "text", text };
            }
            yield { type: "done", message };
        },
    };
}

/** One open question of each kind: to answer, sent to a colleague, and answered by one. */
export function sampleQuestions(): DocumentQuestion[] {
    const [nadia, yanis] = sampleDocument().people;
    const rest = { to: [], declined: [], answer: null, typed: null };
    return [
        {
            ...rest,
            status: "open",
            question: {
                id: "payment",
                prompt: "When is the contractor paid?",
                help: "The share you hold back is your guarantee.",
                input: {
                    type: "shares",
                    items: ["Advance at signature", "On progress", "At handover"],
                    unit: "%",
                    total: 100,
                    step: 5,
                },
            },
        },
        {
            ...rest,
            status: "waiting",
            to: [nadia!],
            question: { id: "beds", prompt: "How many beds open first?", input: { type: "text" } },
        },
        {
            ...rest,
            status: "answered",
            to: [yanis!],
            answer: { text: "Within 4 hours", value: "Within 4 hours" },
            question: { id: "repair", prompt: "How fast are repairs made?", input: { type: "text" } },
        },
    ];
}

/** An answer with everything that can come under it. */
export function withOffers(document: DocumentDetails): DocumentDetails {
    const network: DocumentRef = {
        id: "kora-network",
        title: "Network of 12 hospitals",
        kind: "brd",
        project: { id: "kora", name: "Kora Hospital Network" },
    };
    return {
        ...document,
        messages: [
            {
                id: "p",
                from: "person",
                text: "Compare it with the network document",
                quote: null,
                edits: [],
            },
            {
                id: "a",
                from: "assistant",
                text: "They disagree on the opening. December 2029 is the date that works.",
                quote: null,
                edits: [],
                steps: [
                    {
                        id: "step-1",
                        type: "search",
                        query: "opening date",
                        found: [
                            { title: "Network of 12 hospitals", href: "document:kora/kora-network" },
                            { title: "Handover", href: "knowledge:ouvrage/craft%2Fhandover" },
                        ],
                    },
                    {
                        id: "step-2",
                        type: "web",
                        query: "hospital commissioning time",
                        found: [{ title: "Commissioning", href: "https://example.com/commissioning" }],
                    },
                ],
                comparison: {
                    documents: [network],
                    findings: [
                        {
                            type: "contradiction",
                            summary: "Oran opens in June here and in December there.",
                            here: { section: "5. Schedule", quote: "opens to patients on 1 June 2029" },
                            there: {
                                document: "kora-network",
                                section: "3.2 Openings",
                                quote: "Oran opens in December 2029.",
                            },
                        },
                    ],
                },
                actions: [
                    {
                        id: "open",
                        type: "open",
                        document: network,
                        prompt: "Say that Oran opens in June.",
                        reason: "",
                    },
                    {
                        id: "create",
                        type: "create",
                        title: "Acceptance checklist",
                        prompt: "A checklist for the handover",
                    },
                    { id: "submit", type: "submit" },
                    { id: "detail", type: "detail", field: "dueOn", value: "2027-03-01" },
                    {
                        id: "note",
                        type: "note",
                        title: "Opening dates",
                        markdown: "Oran opens in December 2029.",
                    },
                ],
            },
        ],
    };
}

/** The document once the assistant has answered `request` and nobody settled its edits yet. */
export function withAnswer(request: string) {
    return (document: DocumentDetails): DocumentDetails => {
        const store = sampleDocumentStore(() => document);
        store.ask({ id: document.id, text: request, quote: null, section: null, locale: "en" });
        return store.get(document.id)!;
    };
}
