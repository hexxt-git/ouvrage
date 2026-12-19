import type {
    Answer,
    AssistantMessage,
    AuditFactProposals,
    AuditFieldsFound,
    AssistantStep,
    CompanyFacts,
    Comparison,
    DocumentKind,
    DocumentRef,
    DocumentSettings,
    DocumentStatus,
    DraftPreviewSection,
    FileRole,
    ImageExtension,
    Industry,
    Interview,
    KnowledgeOrigin,
    Locale,
    Offer,
    OfferType,
    OpenOffer,
    Person,
    Question,
    ReviewIssue,
} from "@ouvrage/shared";
import type { EditProposal } from "./tools/propose-edit.js";
import type { EditedSection } from "./sections.js";
import type { IssueChanges, ListedIssue, OtherDocument } from "./tools/issues.js";
import type { ListedQuestion, QuestionChanges } from "./tools/questions.js";

/** What one call to the model used. */
export type AgentUsage = { model: string; inputTokens: number; outputTokens: number; costUsd: number };

/** A part of something the agent can look up. */
export type Passage = {
    /** The address to cite it by: the one a tag of it has (`tagLink`). */
    href: string;
    title: string;
    /** `project` is another document of the same project, `workspace` one of another project. */
    origin: KnowledgeOrigin | "project" | "workspace";
    /** The heading it comes under. */
    section: string;
    text: string;
};

export type LibraryDocument = DocumentRef & {
    href: string;
    status: DocumentStatus;
    /** It belongs to the project at hand. */
    here: boolean;
};

/** Everything the agent may look things up in. The API implements it; a run reaches nothing else. */
export type Library = {
    /** The best matches across the built-in entries, the company's sources and the other documents. */
    search(query: string): Promise<Passage[]>;
    /** Every document of the workspace that can be opened and changed or read, those of the project first. */
    documents(): Promise<LibraryDocument[]>;
    /** A whole entry, source or document by its address; null when there is none. */
    read(href: string): Promise<{ href: string; title: string; markdown: string } | null>;
};

/** Where the images of documents are. The API implements it. */
export type ImageShelf = {
    /** Stores an image and gives the address it has in a text. */
    keep(bytes: Uint8Array, extension: ImageExtension): Promise<string>;
    /** Null when there is none, or it isn't the workspace's. */
    open(address: string): Promise<{ bytes: Uint8Array; mime: string } | null>;
};

export type RunOptions = {
    signal?: AbortSignal;
    /** Called after each call to the model, also when the run then fails. */
    onUsage?: (usage: AgentUsage) => void;
    /** A look-up, when it starts and again when it is over. */
    onStep?: (step: AssistantStep) => void;
};

/** Who the document is for, and what it has to follow. */
export type Background = {
    locale: Locale;
    company: { name: string; industries: string[]; rules: string[] };
    project: { name: string; client: string; brief: string; people: Person[] };
    library: Library;
    /** Opens a public page; null when it can't. Without it only what the web search gives is read. */
    openPage?: (url: string) => Promise<Pick<SitePage, "url" | "title" | "text"> | null>;
};

export type ReadFileInput = { name: string; mime: string; bytes: Uint8Array; locale: Locale };
/** `markdown` is what the file says, in its own language; `summary` is one or two sentences in `locale`. */
export type ReadFile = { markdown: string; summary: string };

/** A document written elsewhere, ready for the editor. `incomplete` says what was left out of it, in `locale`. */
export type ImportedFile = {
    title: string;
    kind: DocumentKind;
    markdown: string;
    incomplete: string | null;
};

export type GivenFile = { name: string; markdown: string };

/** A cahier des charges to audit, as the editor has its text. */
export type AuditInput = { markdown: string; locale: Locale };
/** What the document says: proposed facts of the purchase and the fields, each where it stands. Nothing is judged. */
export type AuditRead = { facts: AuditFactProposals; fields: AuditFieldsFound };

/** A question already dealt with. `answer` is null when it was skipped or waits for a colleague. */
export type AskedQuestion = Pick<Interview["steps"][number], "question" | "status" | "answer" | "source">;

export type InterviewSoFar = Background & {
    asked: AskedQuestion[];
    /** What the person said beside the questions and must be taken into account, in order. */
    remarks?: string[];
    /** What was decided at the step before. */
    title: string | null;
    kind: DocumentKind | null;
    needs: Interview["needs"];
    files: GivenFile[];
    /** The ids of documents it was offered to change instead: each is offered once. */
    offered?: string[];
    /** The ids of questions that can't be sent back to the person: they were once, or a colleague answered. */
    kept?: string[];
    /** They asked for the document now: no more questions. */
    enough?: boolean;
};

/** What was settled before a document was written: its interview. */
export type Prepared = Pick<InterviewSoFar, "asked" | "remarks">;

/** What came of something said beside the questions. */
export type Heard = {
    answers: { questionId: string; answer: Answer }[];
    /** It says more than these answers hold: the questions and the document must take it into account. */
    noted: boolean;
    reply: string;
    /** A document that exists, when changing it is what they want. */
    offer: OpenOffer | null;
    /** They want no more questions, and the document written from what there is. */
    enough?: true;
};

/** What to do after an answer. */
export type NextStep = {
    title: string | null;
    /** Null until the first answers say what is being written. */
    kind: DocumentKind | null;
    needs: Interview["needs"];
    /** Ids of answered questions that no longer apply after the latest change. */
    dropped: string[];
    /** Null when there is enough to write the document. */
    question: Question | null;
    /** A document that exists and may be the one to change. */
    offer?: OpenOffer | null;
    /** An answer that doesn't answer: its question is put again in place of another, with a word on what is missing. */
    again?: { questionId: string; note: string } | null;
};

export type ReviewInput = Background & {
    /** `details` is what is settled about it besides its text, a line each. */
    document: { title: string; kind: DocumentKind; markdown: string; details?: string[] };
    /** What changed since it was read last; null when all of it is to be read. */
    changed?: EditedSection[] | null;
    /** Without thinking: for a text that was read before and that someone is writing. */
    quick?: boolean;
    /** Every issue of the list, those people dismissed too. */
    issues: ListedIssue[];
    prepared?: Prepared;
    /** What the agent proposed and people accepted, as Markdown. */
    accepted?: string[];
    /** What was said about it in the chat. */
    history?: Pick<AssistantMessage, "from" | "text">[];
    /** The other documents of the project, to check the one against. */
    others: OtherDocument[];
};
export type FoundIssue = Omit<ReviewIssue, "id" | "dismissed">;

export type AssistInput = Background & {
    title: string;
    kind: DocumentKind;
    markdown: string;
    /** What is settled about it besides its text, a line each. */
    details?: string[];
    history: Pick<AssistantMessage, "from" | "text">[];
    request: string;
    /** What the person gives with the request. `href` is their address in the library. */
    files?: (GivenFile & { href: string })[];
    /** The names of those that couldn't be read. */
    unread?: string[];
    /** The passage the request is about, and the heading it comes under. */
    quote: string | null;
    section: string | null;
    /** What is still to be found out for it, and the answers its text doesn't have yet. */
    questions?: ListedQuestion[];
    prepared?: Prepared;
    /** Its list of issues, those people dismissed too. */
    issues?: ListedIssue[];
    /** The id of the open issue the request is to fix: every change proposed is for it. */
    issue?: string;
    /** The other documents of the project, to hold a passage against. */
    others?: OtherDocument[];
    /** What people changed in the text since the last answer. */
    edited?: EditedSection[];
    /** What is settled about it, as it is stored. */
    settings?: DocumentSettings;
    /** The buttons it may put under its reply. */
    offers?: OfferType[];
    /** The text is approved: there are only questions to answer. */
    locked: boolean;
    images: ImageShelf;
};

export type Assisted = {
    text: string;
    edits: EditProposal[];
    offers: Offer[];
    comparison: Comparison | null;
    issues: IssueChanges;
} & QuestionChanges;

/** A page of a website as text. `links` lead to the same site. */
export type SitePage = {
    url: string;
    title: string;
    siteName: string;
    description: string;
    text: string;
    links: { url: string; label: string }[];
};
export type ResearchInput = {
    locale: Locale;
    /** The first page. */
    site: SitePage;
    /** Opens another page of the same site; null when it can't. */
    open(url: string): Promise<SitePage | null>;
};
/** `industries` can be empty when none fits; `markdown` is who the company is, in `locale`. */
export type CompanyFound = { name: string; industries: Industry[]; facts: CompanyFacts; markdown: string };

/**
 * All the AI in Ouvrage. It reaches the model and the `library` it is given, nothing else, and returns what it made:
 * the caller decides what is kept.
 */
export type Agent = {
    configured: () => boolean;
    readFile(input: ReadFileInput, options?: RunOptions): Promise<ReadFile>;
    /** Whether a file is the document or material for one, given what the person `said` beside it. */
    sortFile(input: ReadFileInput & { said: string }, options?: RunOptions): Promise<FileRole>;
    /** Takes a document as it is, word for word, and says what it is. */
    importFile(input: ReadFileInput, options?: RunOptions): Promise<ImportedFile>;
    /** Decides the next question, and what the answers so far settle. */
    nextStep(input: InterviewSoFar, options?: RunOptions): Promise<NextStep>;
    /** What the files answer to one question, as the raw value of its input; null when they say nothing. */
    answerFrom(input: InterviewSoFar & { question: Question }, options?: RunOptions): Promise<Answer | null>;
    /** Takes in what the person says at any time, whatever `question` is on screen. */
    listen(
        input: InterviewSoFar & { question: Question | null; said: string },
        options?: RunOptions,
    ): Promise<Heard>;
    /**
     * Writes the document from the answers. `previous` is the draft before the latest answers. A section comes with
     * placeholders for its images (`PENDING_IMAGE`), then again once they are drawn.
     */
    write(
        input: InterviewSoFar & {
            title: string;
            kind: DocumentKind;
            previous: DraftPreviewSection[] | null;
            /** Somebody waits for it. */
            waiting?: boolean;
            images: ImageShelf;
        },
        options?: RunOptions & { onSection?: (section: DraftPreviewSection) => void },
    ): Promise<DraftPreviewSection[]>;
    /** Reads along: what a text nobody asked about changes in its list of issues. */
    review(input: ReviewInput, options?: RunOptions): Promise<IssueChanges>;
    /** Reads a cahier des charges for its audit: the rules are applied by the caller, in code. */
    audit(input: AuditInput, options?: RunOptions): Promise<AuditRead>;
    /** Who a company is, from its own website. */
    research(input: ResearchInput, options?: RunOptions): Promise<CompanyFound>;
    /** `asked` and `settled` are for the list of questions. */
    assist(
        input: AssistInput,
        options?: RunOptions & {
            onText?: (delta: string) => void;
            onDraw?: () => void;
            /** An edit that was just proposed, the very object that is returned at the end. */
            onEdit?: (edit: EditProposal) => void;
        },
    ): Promise<Assisted>;
};
