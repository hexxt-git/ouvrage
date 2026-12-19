import { TRPCError } from "@trpc/server";
import type {
    Answer,
    Person,
    ProjectDetails,
    ProjectQuestion,
    SentQuestion,
    TypedAnswer,
} from "@ouvrage/shared";
import { projectInterviews, type InterviewKey } from "../store/interviews.js";
import { checkAnswerFiles } from "./files.js";
import { hasEmail, isWaiting, settle, shown, stepOf, toRead, type State, type StoredStep } from "./state.js";
import { changeStored, type Desk } from "./stored.js";
import { think } from "./thinking.js";

const notFound = () => new TRPCError({ code: "NOT_FOUND" });

const sentAs = (state: State, id: string) => state.steps.find(({ sent }) => sent?.id === id);

type Found = { key: InterviewKey; from: Person; state: State; step: StoredStep };

/** A question sent to the caller, who has to work on the project still. */
async function find(desk: Desk, project: ProjectDetails, id: string): Promise<Found> {
    const { db, organizationId, session } = desk;
    if (!hasEmail(project.people, session.user.email)) throw notFound();
    for (const { userId, interviewId, person, state } of await projectInterviews<State>(
        db,
        organizationId,
        project.id,
    )) {
        const step = state.heldBy === "agent" ? sentAs(state, id) : undefined;
        if (!step) continue;
        if (!step.sent!.asked.includes(session.user.email)) break;
        return {
            key: { organizationId, userId, projectId: project.id, interviewId },
            from: step.sent!.by ?? person,
            state,
            step,
        };
    }
    throw notFound();
}

const isOpenTo = (step: StoredStep | undefined, email: string) =>
    Boolean(step && isWaiting(step) && hasEmail(step.assignees, email));

function toQuestion({ from, state, step }: Found, project: ProjectDetails, email: string): SentQuestion {
    const status = isOpenTo(step, email)
        ? "open"
        : hasEmail(step.declined, email)
          ? "declined"
          : step.status === "answered" && !step.hiddenBy
            ? hasEmail(step.assignees, email)
                ? "replied"
                : "answered"
            : "withdrawn";
    return {
        id: step.sent!.id,
        project: { id: project.id, name: project.name },
        title: state.title,
        kind: state.kind,
        from,
        at: new Date(step.sent!.at),
        question: step.question,
        typed: step.replies[email] ?? null,
        status,
        by: status === "answered" ? (step.assignees[0] ?? from) : null,
    };
}

export const readSent = async (desk: Desk, project: ProjectDetails, id: string) =>
    toQuestion(await find(desk, project, id), project, desk.session.user.email);

/** Changes the question while it is open to the caller; once it isn't, only says where it stands. */
async function changeSent(
    desk: Desk,
    project: ProjectDetails,
    id: string,
    act: (state: State, step: StoredStep, me: Person) => void,
    quiet = false,
): Promise<{ found: Found; changed: boolean; question: SentQuestion }> {
    const { name, email } = desk.session.user;
    const found = await find(desk, project, id);
    let changed = false;
    const write = (now: State) => {
        const step = sentAs(now, id);
        if (!step || !isOpenTo(step, email)) return;
        act(now, step, { name, email });
        changed = true;
    };
    const state = await changeStored(desk.db, found.key, found.state.id, write, quiet);
    const step = state && sentAs(state, id);
    if (!step) throw notFound();
    const after = { ...found, state, step };
    return { found: after, changed, question: toQuestion(after, project, email) };
}

export const keepReply = async (desk: Desk, project: ProjectDetails, id: string, typed: TypedAnswer) =>
    (
        await changeSent(
            desk,
            project,
            id,
            (_, step, { email }) => {
                step.replies[email] = typed;
            },
            true,
        )
    ).question;

/** The first answer settles the question, and the interview goes on from it. */
export async function reply(desk: Desk, project: ProjectDetails, id: string, answer: Answer) {
    const { state, step } = await find(desk, project, id);
    const files = isOpenTo(step, desk.session.user.email)
        ? await checkAnswerFiles(desk, state, step.question, answer)
        : [];
    const { found, changed, question } = await changeSent(desk, project, id, (state, step, me) => {
        const sent = { ...step.sent!, settledAt: new Date().toISOString() };
        settle(state, step.question.id, { status: "answered", answer, assignees: [me], sent });
        toRead(state, files, false);
        if (state.documentId) return void (stepOf(state, step.question.id)!.late = true);
        state.answersOfOthers++;
        state.owed = true;
        state.stalled = false;
    });
    if (changed) think({ ...desk, userId: found.key.userId }, found.key);
    return question;
}

/** Nobody left to ask leaves the question open, as if it had been skipped. */
export const decline = async (desk: Desk, project: ProjectDetails, id: string) =>
    (
        await changeSent(desk, project, id, (_, step, me) => {
            step.assignees = step.assignees.filter(({ email }) => email !== me.email);
            step.declined = [...(step.declined ?? []), me];
            if (!step.assignees.length) step.status = "skipped";
        })
    ).question;

/** The questions sent in a project that wait for the person with this address, or that this person sent. */
export async function waitingQuestions(
    { db, organizationId }: Pick<Desk, "db" | "organizationId">,
    projectId: string,
    email: string,
): Promise<ProjectQuestion[]> {
    const interviews = await projectInterviews<State>(db, organizationId, projectId);
    return interviews
        .filter(({ state }) => state.heldBy === "agent")
        .flatMap(({ person, interviewId, state }) =>
            shown(state).flatMap((step): ProjectQuestion[] => {
                const mine = hasEmail(step.assignees, email);
                const from = step.sent?.by ?? person;
                if (!step.sent || !isWaiting(step) || !(mine || from.email === email)) return [];
                return [
                    {
                        id: step.sent.id,
                        interviewId,
                        questionId: step.question.id,
                        prompt: step.question.prompt,
                        title: state.title ?? "",
                        documentId: state.documentId ?? null,
                        from,
                        to: step.assignees,
                        mine,
                    },
                ];
            }),
        );
}
