import { randomUUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { TRPCError } from "@trpc/server";
import type { GivenFile, QuestionChanges } from "@ouvrage/agent";
import {
    tagLink,
    type AskAssistantInput,
    type AssistantAction,
    type AssistantEvent,
    type AssistantMessage,
    type AssistantStep,
    type DocumentQuestion,
    type OfferType,
    type ProposedEdit,
} from "@ouvrage/shared";
import { demoAddition, demoAnswer, inPieces } from "@ouvrage/shared/sample-document";
import { runAgent } from "./agent-runs.js";
import { background } from "./background.js";
import { saidIn } from "./conversation.js";
import { detailsFor } from "./details.js";
import { imageShelf } from "./images.js";
import { checkFiles, readUploads, textsOf } from "./interview/files.js";
import { preparedFor } from "./interview/prepared.js";
import { documentQuestions, questionsOf } from "./interview/questions.js";
import type { GivenUpload } from "./interview/state.js";
import type { Desk } from "./interview/stored.js";
import { editedSince } from "./issues.js";
import { logger } from "./logger.js";
import { changeIssues, holdReview, standing } from "./review.js";
import { addMessages, projectTexts, textAtLastAnswer, type findDocument } from "./store/documents.js";
import { documentIssues } from "./store/issues.js";
import { findProject } from "./store/projects.js";
import { streamed } from "./streamed.js";
import { tellDocument } from "./tell.js";

type Asking = Desk & { member: { demo: boolean } };
type Stored = NonNullable<Awaited<ReturnType<typeof findDocument>>>;
type GivenFiles = NonNullable<AssistantMessage["files"]>;
type Events = AsyncGenerator<AssistantEvent, void>;

const EDITED_AT_MOST = 12;
const PIECE_MS = 45;
const EDIT_MS = 450;
const STEP_MS = 900;

const answerOf = (text: string, edits: ProposedEdit[], steps: AssistantStep[] = []): AssistantMessage => ({
    id: randomUUID(),
    from: "assistant",
    text,
    quote: null,
    edits,
    ...(steps.length && { steps }),
});

const proposed = (
    edit: Pick<ProposedEdit, "section" | "before" | "after" | "image"> & Partial<ProposedEdit>,
): ProposedEdit => ({ issueId: null, ...edit, id: randomUUID(), state: "pending" });

/** The buttons an answer may offer, given what can still be done to the document. */
const offersFor = ({ status, archived }: Stored, locked: boolean): OfferType[] => [
    "open",
    "export",
    "note",
    ...(archived ? [] : (["create"] as const)),
    ...(locked ? [] : (["detail", "send"] as const)),
    ...(status === "draft" && !archived ? (["submit"] as const) : []),
];

/** An answer that is already known, as one would come from the model. False when nobody listens any more. */
async function* played(
    { text, edits, steps = [] }: AssistantMessage,
    signal: AbortSignal | undefined,
): AsyncGenerator<AssistantEvent, boolean> {
    for (const step of steps) {
        yield { type: "step", step: { ...step, found: null } };
        await setTimeout(STEP_MS);
        if (signal?.aborted) return false;
        yield { type: "step", step };
    }
    for (const edit of edits) {
        await setTimeout(EDIT_MS);
        if (signal?.aborted) return false;
        yield { type: "edit", edit };
    }
    for (const piece of inPieces(text)) {
        await setTimeout(PIECE_MS);
        if (signal?.aborted) return false;
        yield { type: "text", text: piece };
    }
    return true;
}

/** The answer of a sample document, which remembers it itself. */
export async function* playSample(message: AssistantMessage, signal: AbortSignal | undefined): Events {
    if (yield* played(message, signal)) yield { type: "done", message };
}

/** Streams the answer to a request about a stored document. Only a finished one is kept. */
export async function* answerRequest(
    ctx: Asking,
    document: Stored,
    input: AskAssistantInput,
    signal: AbortSignal | undefined,
): Events {
    const locked = document.status === "approved" || Boolean(document.archived);
    const questions = locked ? [] : await documentQuestions(ctx, document.project.id, document.id);
    const answering = ctx.member.demo ? scripted : written;
    const release = holdReview(document.id);
    try {
        yield* answering(ctx, { document, input, questions, locked, signal });
    } finally {
        release();
    }
}

type Request = {
    document: Stored;
    input: AskAssistantInput;
    questions: DocumentQuestion[];
    locked: boolean;
    signal: AbortSignal | undefined;
};

async function* scripted(ctx: Asking, request: Request): Events {
    const { document, input, questions, signal } = request;
    const own = questions.find(({ question }) => question.id === input.answered);
    const { text, edits, steps } = own?.answer
        ? demoAddition(document, own.question.prompt, own.answer.text)
        : demoAnswer(document, input);
    const message = answerOf(text, edits.map(proposed), steps);
    if (!(yield* played(message, signal))) return;
    await keep(ctx, request, {
        message,
        files: input.files?.map(({ name }) => ({ name, href: null })),
        changes: { asked: [], settled: [] },
    });
    yield { type: "done", message };
}

async function* written(ctx: Asking, request: Request): Events {
    const { document, input, questions, locked, signal } = request;
    if (input.files?.length && document.archived)
        throw new TRPCError({ code: "CONFLICT", message: "The project is archived." });
    const uploads = await checkFiles(ctx, input.files ?? []);
    const [known, others, before, prepared] = await Promise.all([
        documentIssues(ctx.db, document.id),
        projectTexts(ctx.db, ctx.organizationId, document.project.id, document.id),
        textAtLastAnswer(ctx.db, document.id),
        preparedFor(ctx.db, ctx.organizationId, document.project.id, document.id),
    ]);
    const issues = standing(document.markdown, known);
    const issue = issues.find(({ id, dismissed }) => id === input.issue && !dismissed)?.id;
    const edits: ProposedEdit[] = [];
    const steps: AssistantStep[] = [];
    let files: GivenFiles | undefined;
    let answer: Awaited<ReturnType<typeof ctx.agent.assist>>;
    try {
        answer = yield* streamed<AssistantEvent, typeof answer>((emit) => {
            const onStep = (step: AssistantStep) => {
                if (step.found) steps.push(step);
                emit({ type: "step", step });
            };
            return runAgent(ctx, "assist", async (agent, options) => {
                const given = uploads.length ? await readGiven(ctx, request, uploads, onStep) : null;
                files = given?.map(({ name, href }) => ({ name, href }));
                return agent.assist(
                    {
                        ...(given && {
                            files: given.flatMap(({ href, ...file }) => (href ? [{ ...file, href }] : [])),
                            unread: given.filter(({ href }) => !href).map(({ name }) => name),
                        }),
                        ...(await background(ctx, document.project.id, input.locale, document.id)),
                        title: document.title,
                        kind: document.kind,
                        markdown: document.markdown,
                        details: detailsFor(document.kind, document.details, document.project.client),
                        settings: document.details,
                        offers: offersFor(document, locked),
                        history: saidIn(document.messages),
                        issues,
                        issue,
                        prepared,
                        others,
                        edited:
                            before === null
                                ? []
                                : editedSince(before, document.markdown).slice(0, EDITED_AT_MOST),
                        request: input.text,
                        quote: input.quote,
                        section: input.section,
                        questions,
                        locked,
                        images: imageShelf(ctx.storage, ctx.organizationId),
                    },
                    {
                        ...options,
                        signal,
                        onText: (text) => emit({ type: "text", text }),
                        onDraw: () => emit({ type: "drawing" }),
                        onStep,
                        onEdit: (made) => {
                            const edit = proposed({ issueId: issue ?? null, ...made });
                            edits.push(edit);
                            emit({ type: "edit", edit });
                        },
                    },
                );
            });
        });
    } catch (error) {
        if (signal?.aborted) return;
        if (error instanceof TRPCError) throw error;
        logger.error("agent: the assistant failed", { error });
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The assistant failed." });
    }
    if (signal?.aborted) return;
    const { text, asked, offers, comparison } = answer;
    const { email } = ctx.session.user;
    // A question is never sent to the one who asks it.
    const actions = offers.flatMap((offer): AssistantAction[] => {
        if (offer.type !== "send") return [{ id: randomUUID(), ...offer }];
        const to = offer.to.filter((person) => person.email !== email);
        return to.length ? [{ id: randomUUID(), ...offer, to }] : [];
    });
    const message: AssistantMessage = {
        ...answerOf(text, edits, steps),
        ...(actions.length && { actions }),
        ...(comparison && { comparison }),
        ...(asked.length && { asked: asked.map(({ prompt }) => prompt) }),
    };
    await keep(ctx, request, { message, files, changes: answer });
    const { found, cleared } = answer.issues;
    if (found.length || cleared.length) {
        await ctx.db.transaction((tx) =>
            changeIssues(tx, ctx.organizationId, document.id, answer.issues, others),
        );
        await tellDocument(ctx.db, ctx.organizationId, document.id);
    }
    yield { type: "done", message };
}

/** Reads the files given with the request, as sources of the project, and says so as it does. */
async function readGiven(
    ctx: Asking,
    { document, input }: Request,
    uploads: GivenUpload[],
    onStep: (step: AssistantStep) => void,
): Promise<(Omit<GivenFile, "href"> & GivenFiles[number])[]> {
    const reading = uploads.map(({ name }, at) => ({ id: `file-${at}`, type: "read" as const, query: name }));
    for (const step of reading) onStep({ ...step, found: null });
    const ids = await readUploads(ctx, document.project.id, uploads, input.locale);
    return Promise.all(
        uploads.map(async ({ key, name }, at) => {
            const source = ids.get(key);
            const [text] = source ? await textsOf(ctx, [{ source, name }]) : [];
            const href =
                text && source
                    ? tagLink({ type: "knowledge", origin: "company", id: source, title: name }).href
                    : null;
            onStep({ ...reading[at]!, found: href ? [{ title: name, href }] : [] });
            return { name, href, markdown: text?.markdown ?? "" };
        }),
    );
}

/** Keeps the request with its answer, and what the answer changed in the document's questions. */
async function keep(
    ctx: Asking,
    { document, input }: Request,
    {
        message,
        files,
        changes,
    }: {
        message: AssistantMessage;
        files: GivenFiles | undefined;
        changes: QuestionChanges;
    },
) {
    const { text, quote, answered, locale } = input;
    const request: AssistantMessage = {
        id: randomUUID(),
        from: "person",
        text,
        quote,
        edits: [],
        by: { name: ctx.session.user.name, email: ctx.session.user.email },
        ...(files && { files }),
    };
    await addMessages(ctx.db, document.id, [request, message], document.markdown);
    await tellDocument(ctx.db, ctx.organizationId, document.id, ctx.userId);
    if (!changes.asked.length && !changes.settled.length && !answered) return;
    const project = await findProject(ctx.db, ctx.organizationId, document.project.id, ctx.samples);
    if (!project) return;
    await questionsOf(ctx, project, document)
        .follow(changes, { answered, worked: message.edits.length > 0, locale })
        .catch((error: unknown) => logger.error("agent: the questions were not kept", { error }));
}
