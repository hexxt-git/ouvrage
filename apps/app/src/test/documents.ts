import type {
    AskAssistantInput,
    AssistantEvent,
    DocumentDetails,
    DocumentStatus,
    EditState,
} from "@ouvrage/shared";
import { inPieces, sampleDocumentStore } from "@ouvrage/shared/sample-document";

const ME = { name: "Amina Haddad", email: "amina@example.com" };

/** Answers the document routes from memory; the assistant writes a piece every `pace` milliseconds. */
export function documentHandlers({
    change,
    pace = 40,
}: {
    /** Starts from a document in another state. */
    change?: (document: DocumentDetails) => DocumentDetails;
    pace?: number;
} = {}) {
    const store = sampleDocumentStore();
    const changed = new Set<string>();
    const found = <T>(answer: T | undefined): T => {
        if (!answer) throw new Error("not found");
        return answer;
    };
    return {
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
        "documents.setStatus": (input: unknown) => {
            const { id, status } = input as { id: string; status: DocumentStatus };
            store.setStatus(id, status);
            return { status };
        },
        "documents.rename": (input: unknown) => {
            const { id, title } = input as { id: string; title: string };
            store.rename(id, title);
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
            for (const text of inPieces(message.text)) {
                await new Promise((resolve) => setTimeout(resolve, pace));
                yield { type: "text", text };
            }
            yield { type: "done", message };
        },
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
