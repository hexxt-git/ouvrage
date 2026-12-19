import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import type { AskedQuestion, Heard, NextStep } from "@ouvrage/agent";
import type {
    Answer,
    AssistantStep,
    Attachment,
    DocumentKind,
    DocumentQuestion,
    DraftPreviewSection,
    Interview,
    InterviewStep,
    Locale,
    Need,
    OpenInterview,
    OpenOffer,
    Person,
    Question,
    Remark,
    TypedAnswer,
} from "@ouvrage/shared";

/** An uploaded file, checked to be its uploader's. */
export type GivenUpload = { key: string; name: string; mime: string; size: number; by: string };

export type StoredStep = InterviewStep & {
    /** What its answer was when the next question was last chosen; null when it had none. */
    weighed: unknown;
    /** Set while another answer makes it pointless: the answers that would bring it back, by question. */
    hiddenBy: Record<string, unknown> | null;
    /** The last time it was sent to others, the `asked`, by email. `id` is in the address they answer it at. `by` is
     *  who sent it, when that isn't whose interview it is. */
    sent: { id: string; at: string; settledAt: string | null; asked: string[]; by?: Person } | null;
    /** What those it was sent to have typed, by email. */
    replies: Record<string, TypedAnswer>;
    /** Answered once the document was written: its text doesn't have it yet. */
    late?: boolean;
};

/** `noted`: what is asked and written next takes it into account. */
type StoredRemark = Remark & { noted: boolean };

/** An interview held by the agent, as its row keeps it. */
export type State = {
    heldBy: "agent";
    /** Another one once the person starts over. */
    id: string;
    /** The document it became. It asks nothing more by itself then: it holds that document's questions. */
    documentId?: string;
    locale: Locale;
    title: string | null;
    kind: DocumentKind | null;
    needs: Need[];
    steps: StoredStep[];
    /** Absent from interviews stored before there were any. */
    remarks?: StoredRemark[];
    question: Question | null;
    typed: Record<string, TypedAnswer>;
    /** The agent has to think the answers through. It stays until that is done, so a restart picks it up. */
    owed: boolean;
    stalled: boolean;
    /** What was looked up for the question that is up, or is being looked up for the next one. */
    lookUps?: AssistantStep[];
    /** A document to change instead, offered with the question that is up. */
    offer?: OpenOffer | null;
    /** The ids of the documents offered so far. */
    offered?: string[];
    /** The last question put again, and why. */
    again?: { questionId: string; note: string } | null;
    /** The questions put again so far: each is once at most. */
    putAgain?: string[];
    /** What was looked up for the draft. */
    draftLookUps?: AssistantStep[];
    /** The person asked for the document as it is: nothing more is asked. */
    enough?: boolean;
    /** Files still to read. Those with `fill` are then searched for answers. */
    reading: (GivenUpload & { fill: boolean })[];
    /** The files being searched for answers, and how many more questions they may answer. */
    filling: { names: string[]; left: number } | null;
    unread: string[];
    /** Files read. Those with `answers` count while that question's answer holds them. */
    files: { source: string; key: string; name: string; answers: string | null }[];
    draft: DraftPreviewSection[] | null;
    /** The revision the draft was written from; null until one is whole. */
    drafted: number | null;
    /** The revision a draft couldn't be written from. */
    undrafted: number | null;
    /** Goes up with everything the document depends on. */
    revision: number;
    /** Goes up when the person moves on, which makes a thought under way useless. */
    moves: number;
    /** Goes up when a colleague answers, which a thought under way survives. */
    answersOfOthers: number;
    updatedAt: string;
};

const FILLED_AT_MOST = 12;
const ID_MAX = 80;

const OPENING: Record<Locale, Question> = {
    en: {
        id: "need",
        prompt: "What do you need?",
        help: "Say it as you would to a colleague. Rough is fine: the next questions fill the gaps.",
        input: { type: "longText" },
    },
    fr: {
        id: "need",
        prompt: "De quoi avez-vous besoin ?",
        help: "Dites-le comme à un collègue. Une idée suffit : les questions suivantes complètent.",
        input: { type: "longText" },
    },
};

export const newState = (locale: Locale): State => ({
    heldBy: "agent",
    id: randomUUID(),
    locale,
    title: null,
    kind: null,
    needs: [],
    steps: [],
    question: OPENING[locale],
    typed: {},
    owed: false,
    stalled: false,
    reading: [],
    filling: null,
    unread: [],
    files: [],
    draft: null,
    drafted: null,
    undrafted: null,
    revision: 0,
    moves: 0,
    answersOfOthers: 0,
    updatedAt: new Date().toISOString(),
});

export const shown = ({ steps }: State) => steps.filter(({ hiddenBy }) => !hiddenBy);
export const stepOf = (state: State, questionId: string) =>
    shown(state).find(({ question }) => question.id === questionId);
export const questionOf = (state: State, questionId: string): Question | undefined =>
    state.question?.id === questionId ? state.question : stepOf(state, questionId)?.question;

/** The language follows the reader until the first answer. */
export function speak(state: State, locale: Locale) {
    if (state.steps.length || state.locale === locale || state.question?.id !== OPENING[locale].id) return;
    state.locale = locale;
    state.question = OPENING[locale];
}

const valueOf = (step: StoredStep | undefined): unknown => step?.answer?.value ?? null;

/** The answers that aren't what they were when the next question was last chosen, as they were then. */
const changes = (state: State): Record<string, unknown> =>
    Object.fromEntries(
        shown(state)
            .filter((step) => !isDeepStrictEqual(valueOf(step), step.weighed))
            .map((step) => [step.question.id, step.weighed]),
    );
export const hasChanged = (state: State) => Object.keys(changes(state)).length > 0;

function touch(state: State) {
    state.revision++;
    state.updatedAt = new Date().toISOString();
}

/** Puts what became of a question in the place of what was there. */
export function settle(
    state: State,
    questionId: string,
    {
        answer = null,
        ...given
    }: Pick<StoredStep, "status"> & Partial<Pick<StoredStep, "answer" | "assignees" | "source" | "sent">>,
) {
    const own = stepOf(state, questionId);
    const question = questionOf(state, questionId);
    if (!question) return;
    const step: StoredStep = {
        assignees: [],
        source: null,
        sent: null,
        ...given,
        question,
        // As JSON keeps it, or it would differ from itself once stored.
        answer: answer && { text: answer.text, value: JSON.parse(JSON.stringify(answer.value ?? null)) },
        declined: [],
        weighed: own?.weighed ?? null,
        hiddenBy: null,
        replies: {},
    };
    state.steps = own ? state.steps.map((item) => (item === own ? step : item)) : [...state.steps, step];
    if (state.question?.id === questionId) state.question = null;
    // Put off, it still holds what was typed, for when it is opened again.
    if (answer) delete state.typed[questionId];
    touch(state);
}

/** Whether a question already is where a request would put it. */
export const isSettled = (
    step: StoredStep,
    {
        status,
        answer,
        assignees,
    }: Pick<StoredStep, "status"> & Partial<Pick<StoredStep, "answer" | "assignees">>,
) =>
    step.status === status &&
    (!answer || isDeepStrictEqual(step.answer?.value, JSON.parse(JSON.stringify(answer.value ?? null)))) &&
    (!assignees ||
        (assignees.length === step.assignees.length &&
            assignees.every(({ email }) => hasEmail(step.assignees, email))));

/** Keeps what is being typed; on a question already answered, an `answer` replaces the old one. */
export function keepTyped(state: State, questionId: string, typed: TypedAnswer, answer: Answer | null) {
    const own = stepOf(state, questionId);
    if (answer && own?.answer) {
        if (isDeepStrictEqual(JSON.parse(JSON.stringify(answer.value ?? null)), own.answer.value)) {
            delete state.typed[questionId];
            return;
        }
        return settle(state, questionId, { status: "answered", answer, source: typed.source });
    }
    state.typed[questionId] = typed;
    state.updatedAt = new Date().toISOString();
}

/**
 * Has the rest thought through again after the person's move, and brings back what applies again. `stay` leaves the
 * question that is up where it is.
 */
export function owe(state: State, { stay = false } = {}) {
    for (const step of state.steps)
        if (
            step.hiddenBy &&
            Object.entries(step.hiddenBy).every(([id, before]) =>
                isDeepStrictEqual(valueOf(state.steps.find(({ question }) => question.id === id)), before),
            )
        )
            step.hiddenBy = null;
    // A question someone began to answer stays, or what they typed would be out of sight.
    if (!stay && state.question && !(state.question.id in state.typed)) state.question = null;
    if (!state.question) {
        state.lookUps = [];
        state.offer = null;
    }
    state.moves++;
    state.owed = true;
    state.stalled = false;
    state.unread = [];
}

/** The interview as a call to the agent saw it. */
export type Seen = Pick<State, "id" | "moves" | "answersOfOthers" | "revision"> & {
    changes: Record<string, unknown>;
    values: Record<string, unknown>;
};
export const see = (state: State): Seen => ({
    id: state.id,
    moves: state.moves,
    answersOfOthers: state.answersOfOthers,
    revision: state.revision,
    changes: changes(state),
    values: Object.fromEntries(shown(state).map((step) => [step.question.id, valueOf(step)])),
});

/** The agent names its questions: one of its ids may be taken already, by a question that isn't the same. */
function named(state: State, question: Question): Question {
    const wanted = question.id.trim().slice(0, ID_MAX) || "question";
    const taken = (id: string) => id in state.typed || state.steps.some((step) => step.question.id === id);
    let id = wanted;
    for (let count = 2; taken(id); count++) id = `${wanted}-${count}`;
    return { ...question, id };
}

/** Puts a question back up with the answer it had, to be completed. */
function putAgain(state: State, again: NonNullable<NextStep["again"]>) {
    const step = stepOf(state, again.questionId);
    if (!step?.answer) {
        state.stalled = true;
        return;
    }
    const { question, answer, source } = step;
    state.steps = state.steps.filter((own) => own !== step);
    state.question = question;
    state.typed[question.id] = { value: answer.value, source };
    state.again = again;
    state.putAgain = [...(state.putAgain ?? []), question.id];
    touch(state);
}

/**
 * Takes in what the agent decided from what it had `seen`. Nothing is kept once the person has moved on; a
 * colleague's answer in the meantime only means thinking again, behind the question that is now up.
 */
export function decide(state: State, seen: Seen, next: NextStep) {
    if (state.moves !== seen.moves) return;
    state.title = next.title ?? state.title;
    state.kind = next.kind ?? state.kind;
    state.needs = next.needs;
    const given = Object.entries(seen.changes);
    const replaced = given.filter(([, before]) => before !== null);
    const hiddenBy = Object.fromEntries(replaced.length ? replaced : given);
    for (const step of shown(state)) {
        const { id } = step.question;
        if (id in seen.values) step.weighed = seen.values[id];
        if (!given.length || !next.dropped.includes(id) || id in seen.changes) continue;
        step.hiddenBy = hiddenBy;
        touch(state);
    }
    state.owed = state.answersOfOthers !== seen.answersOfOthers;
    state.stalled = false;
    if (next.offer) {
        state.offer = next.offer;
        state.offered = [...(state.offered ?? []), next.offer.document.id];
    }
    if (state.question) return;
    if (next.again) putAgain(state, next.again);
    else if (next.question) state.question = named(state, next.question);
}

/** What is being looked up for the next question; behind one that is up it isn't shown. */
export function lookedUp(state: State, seen: Seen, steps: AssistantStep[]) {
    if (state.moves === seen.moves && !state.question) state.lookUps = steps;
}

export function lookedUpFor(state: State, remarkId: string, steps: AssistantStep[]) {
    const remark = state.remarks?.find(({ id }) => id === remarkId);
    if (remark) remark.lookUps = steps;
}

/** The agent failed. Behind a question that is up that only leaves the needs as they were. */
export function fail(state: State, seen: Seen) {
    if (state.moves !== seen.moves) return;
    state.owed = false;
    state.filling = null;
    state.stalled = !state.question;
}

export function addRemark(state: State, text: string) {
    state.remarks ??= [];
    state.remarks.push({
        id: randomUUID(),
        text,
        after: shown(state).length,
        status: "reading",
        reply: "",
        changed: [],
        noted: false,
    });
    state.updatedAt = new Date().toISOString();
}

/** The remark the agent has to read now. */
export const unheard = ({ remarks = [] }: State) => remarks.find(({ status }) => status === "reading");

/** What the person said that the answers don't hold. */
export const notedIn = ({ remarks = [] }: State) =>
    remarks.filter(({ noted }) => noted).map(({ text }) => text);

/** Takes in what came of a remark. An answer the person gave in the meantime stays. `heard` is null when it failed. */
export function takeIn(state: State, remarkId: string, seen: Seen, heard: Heard | null) {
    const remark = state.remarks?.find(({ id }) => id === remarkId);
    if (!remark) return;
    remark.status = heard ? "done" : "failed";
    remark.reply = heard?.reply ?? "";
    if (heard?.offer) {
        remark.offer = heard.offer;
        state.offered = [...(state.offered ?? []), heard.offer.document.id];
    }
    // What couldn't be read still counts: the next question and the document are given the words themselves.
    remark.noted = heard?.noted ?? true;
    for (const { questionId, answer } of heard?.answers ?? []) {
        const step = stepOf(state, questionId);
        if (!questionOf(state, questionId)) continue;
        if (!isDeepStrictEqual(valueOf(step), seen.values[questionId] ?? null)) continue;
        settle(state, questionId, { status: "answered", answer });
        remark.changed.push(questionId);
    }
    if (heard?.enough) {
        state.enough = true;
        state.question = null;
    }
    if (!remark.noted && !remark.changed.length && !heard?.enough) return;
    touch(state);
    owe(state, { stay: true });
}

/** The interview is now a document: what was under way stops, and the questions left wait there. */
export function close(state: State, documentId: string) {
    state.documentId = documentId;
    state.draft = null;
    state.owed = false;
    state.stalled = false;
    state.reading = [];
    state.filling = null;
    state.moves++;
}

/** Adds a question for later, without putting it up. */
export function addQuestion(state: State, question: Question) {
    state.steps.push({
        question: named(state, question),
        status: "skipped",
        answer: null,
        assignees: [],
        source: null,
        declined: [],
        weighed: null,
        hiddenBy: null,
        sent: null,
        replies: {},
    });
    state.updatedAt = new Date().toISOString();
}

/** What is still to be found out for the document, the question that was up first, and the answers its text lacks. */
export function pending(state: State): DocumentQuestion[] {
    const typed = ({ id }: Question) => state.typed[id] ?? null;
    const up: DocumentQuestion[] = state.question
        ? [
              {
                  question: state.question,
                  status: "open",
                  to: [],
                  declined: [],
                  answer: null,
                  typed: typed(state.question),
              },
          ]
        : [];
    const left = shown(state).filter(({ status, late }) => status !== "answered" || late);
    return [
        ...up,
        ...left.map((step): DocumentQuestion => {
            const { question, status, assignees, declined = [], answer } = step;
            return {
                question,
                status: status === "answered" ? "answered" : isWaiting(step) ? "waiting" : "open",
                to: assignees,
                declined,
                answer,
                typed: typed(question),
            };
        }),
    ];
}

/** The files that answer a question of type `files`. */
export const filesIn = (question: Question, answer: Pick<Answer, "value"> | null): Attachment[] =>
    question.input.type === "files" && Array.isArray(answer?.value) ? (answer.value as Attachment[]) : [];

/** The files that count: those given with an answer do as long as it holds them. */
export const filesOf = (state: State) =>
    state.files.filter(({ key, answers }) => {
        if (!answers) return true;
        const step = stepOf(state, answers);
        return step && filesIn(step.question, step.answer).some((file) => file.key === key);
    });

export function toRead(state: State, files: GivenUpload[], fill: boolean) {
    const known = new Set([...state.reading, ...state.files].map(({ key }) => key));
    state.reading.push(...files.filter(({ key }) => !known.has(key)).map((file) => ({ ...file, fill })));
    state.updatedAt = new Date().toISOString();
}

/** Takes in which files were read: `sources` by key, null for one that couldn't be. */
export function haveRead(state: State, sources: Map<string, string | null>) {
    const done = state.reading.filter(({ key }) => sources.has(key));
    state.reading = state.reading.filter(({ key }) => !sources.has(key));
    const found = done.flatMap((file) => {
        const source = sources.get(file.key);
        return source ? [{ ...file, source }] : [];
    });
    state.unread = done.filter(({ key }) => !sources.get(key)).map(({ name }) => name);
    for (const { key, name, source } of found) {
        const step = shown(state).find((item) =>
            filesIn(item.question, item.answer).some((file) => file.key === key),
        );
        state.files.push({ key, name, source, answers: step?.question.id ?? null });
    }
    if (found.length) state.revision++;
    const names = found.filter(({ fill }) => fill).map(({ name }) => name);
    if (names.length) state.filling = { names, left: FILLED_AT_MOST };
}

export const answered = (state: State) => shown(state).filter(({ status }) => status === "answered").length;

export const askedOf = (state: State): AskedQuestion[] =>
    shown(state).map(({ question, status, answer, source }) => ({ question, status, answer, source }));

export function readState(state: State, id: string, project: Interview["project"]): Interview {
    return {
        id,
        locale: state.locale,
        project,
        title: state.title,
        kind: state.kind,
        needs: state.needs,
        steps: shown(state).map(({ question, status, answer, assignees, source, declined }) => ({
            question,
            status,
            answer,
            assignees,
            source,
            declined,
        })),
        remarks: (state.remarks ?? []).map(({ noted: _, ...remark }) => remark),
        question: state.question,
        note: state.again && state.again.questionId === state.question?.id ? state.again.note : null,
        lookUps: state.lookUps ?? [],
        offer: state.offer ?? null,
        draftLookUps: state.draftLookUps ?? [],
        thinking: state.owed && !state.question,
        stalled: state.stalled,
        reading: [
            ...state.reading.filter(({ fill }) => fill).map(({ name }) => name),
            ...(state.filling?.names ?? []),
        ],
        unread: state.unread,
        scripted: false,
        draft: state.draft?.length ? state.draft : null,
        documentId: state.documentId ?? null,
        typed: state.typed,
        updatedAt: new Date(state.updatedAt),
    };
}

export const openState = (state: State): Omit<OpenInterview, "id"> | null =>
    !state.documentId &&
    (state.steps.length || Object.keys(state.typed).length || state.reading.length || state.files.length)
        ? {
              title: state.title,
              kind: state.kind,
              answers: answered(state),
              updatedAt: new Date(state.updatedAt),
          }
        : null;

/** A question sent to others that still waits for them. */
export const isWaiting = ({ status, sent, hiddenBy }: StoredStep) =>
    status === "assigned" && sent !== null && !hiddenBy;

export const hasEmail = (people: Person[] | undefined, email: string) =>
    Boolean(people?.some((person) => person.email === email));
