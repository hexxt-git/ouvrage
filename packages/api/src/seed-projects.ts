import type {
    Answer,
    AuditFactProposals,
    AuditFieldsFound,
    DocumentKind,
    DocumentSettings,
    EditState,
    Locale,
    Need,
    ProposedEdit,
    Question,
    ReviewIssue,
} from "@ouvrage/shared";
import { FURNITURE_PROJECTS } from "./seed-audits.js";
import { INSPECTION_PROJECTS } from "./seed-inspections.js";
import { SCHOOL_PROJECTS } from "./seed-school.js";

/** People are named by their address; every moment is a number of days before the seed runs. */
type Moment = { by: string; daysAgo: number };

type SeedIssue = Omit<ReviewIssue, "id" | "dismissed" | "against"> & {
    /** The other side of a contradiction, in an earlier document of the same project. */
    against?: { title: string; section: string; quote: string };
};

type SeedDocument = {
    title: string;
    kind: DocumentKind;
    details?: DocumentSettings;
    /** The oldest first; the last one is the text as it stands. */
    versions: (Moment & { markdown: string })[];
    submitted?: Moment;
    approved?: Moment;
    issues?: SeedIssue[];
    /** It was brought in from this file and audited: the rules find its issues. */
    audit?: { file: string; locale: Locale; proposals: AuditFactProposals; fields: AuditFieldsFound };
    /** What people asked of the assistant, and its answers. */
    messages?: (
        | { text: string }
        | {
              answer: string;
              edits?: (Omit<ProposedEdit, "id" | "issueId" | "state"> & { state: EditState })[];
          }
    )[];
};

/** Questions someone left open. A step without an answer was sent to a colleague. */
export type SeedInterview = Moment & {
    locale: Locale;
    title: string;
    kind: DocumentKind;
    needs: Need[];
    steps: { question: Question; answer?: Answer; sentTo?: string }[];
    question: Question;
};

export type SeedProject = Moment & {
    name: string;
    client: string;
    brief: string;
    people: string[];
    /** An image is written as `seed:<file>`, a file of the `seed` folder. */
    documents: SeedDocument[];
    interview?: SeedInterview;
    /** Put away once its documents were done. */
    archived?: Moment;
};

/** One story: schools are built, opened to pupils and inspected. */
export const SEED_PROJECTS: SeedProject[] = [
    ...SCHOOL_PROJECTS,
    ...INSPECTION_PROJECTS,
    ...FURNITURE_PROJECTS,
];
