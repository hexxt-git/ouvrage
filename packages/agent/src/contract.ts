import type {
    Answer,
    AssistantMessage,
    AssistantStep,
    CompanyFacts,
    DocumentKind,
    DraftPreviewSection,
    ImageExtension,
    Industry,
    Interview,
    KnowledgeOrigin,
    Locale,
    Person,
    Question,
    ReviewIssue,
} from "@ouvrage/shared";
import type { EditProposal } from "./tools/propose-edit.js";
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

/** Everything the agent may look things up in. The API implements it; a run reaches nothing else. */
export type Library = {
    /** The best matches across the built-in entries, the company's sources and the other documents. */
    search(query: string): Promise<Passage[]>;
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
};

/** Who the document is for, and what it has to follow. */
export type Background = {
    locale: Locale;
    company: { name: string; industries: string[]; rules: string[] };
    project: { name: string; client: string; brief: string; people: Person[] };
    library: Library;
};

export type ReadFileInput = { name: string; mime: string; bytes: Uint8Array; locale: Locale };
/** `markdown` is what the file says, in its own language; `summary` is one or two sentences in `locale`. */
export type ReadFile = { markdown: string; summary: string };

export type GivenFile = { name: string; markdown: string };

/** A question already dealt with. `answer` is null when it was skipped or waits for a colleague. */
export type AskedQuestion = Pick<Interview["steps"][number], "question" | "status" | "answer" | "source">;

export type InterviewSoFar = Background & {
    asked: AskedQuestion[];
    /** What was decided at the step before. */
    title: string | null;
    kind: DocumentKind | null;
    needs: Interview["needs"];
    files: GivenFile[];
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
};

export type ReviewInput = Background & {
    /** `details` is what is settled about it besides its text, a line each. */
    document: { title: string; kind: DocumentKind; markdown: string; details?: string[] };
    /** The headings under which it changed since it was read last; null when all of it is to be checked. */
    changed?: string[] | null;
    /** What was found missing and still is as far as anyone knows. */
    missing?: Pick<ReviewIssue, "section" | "summary">[];
    /** The other documents of the project, to check the one against. */
    others: { id: string; title: string; kind: DocumentKind; markdown: string }[];
    /** What people dismissed, so that it isn't found again. */
    dismissed: Pick<ReviewIssue, "category" | "quote" | "section" | "summary">[];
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
    /** The text is approved: there are only questions to answer. */
    locked: boolean;
    images: ImageShelf;
};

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
    /** Decides the next question, and what the answers so far settle. */
    nextStep(input: InterviewSoFar, options?: RunOptions): Promise<NextStep>;
    /** What the files answer to one question, as the raw value of its input; null when they say nothing. */
    answerFrom(input: InterviewSoFar & { question: Question }, options?: RunOptions): Promise<Answer | null>;
    /**
     * Writes the document from the answers. `previous` is the draft before the latest answers. A section comes with
     * placeholders for its images (`PENDING_IMAGE`), then again once they are drawn.
     */
    write(
        input: InterviewSoFar & {
            title: string;
            kind: DocumentKind;
            previous: DraftPreviewSection[] | null;
            images: ImageShelf;
        },
        options?: RunOptions & { onSection?: (section: DraftPreviewSection) => void },
    ): Promise<DraftPreviewSection[]>;
    review(input: ReviewInput, options?: RunOptions): Promise<FoundIssue[]>;
    /** Who a company is, from its own website. */
    research(input: ResearchInput, options?: RunOptions): Promise<CompanyFound>;
    /** `suggestions` are requests worth making next; `asked` and `settled` are for the list of questions. */
    assist(
        input: AssistInput,
        options?: RunOptions & {
            onText?: (delta: string) => void;
            onDraw?: () => void;
            /** An edit that was just proposed, the very object that is returned at the end. */
            onEdit?: (edit: EditProposal) => void;
            /** A look-up, when it starts and again when it is over. */
            onStep?: (step: AssistantStep) => void;
        },
    ): Promise<{ text: string; edits: EditProposal[]; suggestions: string[] } & QuestionChanges>;
};
