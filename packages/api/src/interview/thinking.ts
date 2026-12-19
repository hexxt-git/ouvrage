import type { AssistantStep } from "@ouvrage/shared";
import { runAgent } from "../agent-runs.js";
import { logger } from "../logger.js";
import type { InterviewKey } from "../store/interviews.js";
import { draftSoon, soFar } from "./drafting.js";
import { readUploads, textsOf } from "./files.js";
import {
    decide,
    fail,
    filesOf,
    haveRead,
    lookedUp,
    lookedUpFor,
    owe,
    see,
    settle,
    takeIn,
    unheard,
    type State,
} from "./state.js";
import { changeStored, idOf, loadState, type Desk } from "./stored.js";

export const THINK_AT_MOST_MS = 3 * 60_000;

async function read(desk: Desk, key: InterviewKey, { id, reading, locale }: State) {
    const sources = await readUploads(desk, key.projectId, reading, locale);
    await changeStored(desk.db, key, id, (state) => haveRead(state, sources));
}

/** Answers the question that is up from the files given at the start, or leaves it to the person. */
async function fill(desk: Desk, key: InterviewKey, state: State) {
    const { id, question, filling } = state;
    const seen = see(state);
    const names = filling!.names;
    const stop = (now: State) => void (now.filling = null);
    if (!question || question.id in state.typed || filling!.left < 1)
        return changeStored(desk.db, key, id, stop);
    const input = await soFar(desk, key, state);
    const files = await textsOf(
        desk,
        filesOf(state).filter(({ name }) => names.includes(name)),
    );
    const answer = await runAgent(desk, "answerFrom", (agent, options) =>
        agent.answerFrom(
            { ...input, files, question },
            { ...options, signal: AbortSignal.timeout(THINK_AT_MOST_MS) },
        ),
    );
    return changeStored(desk.db, key, id, (now) => {
        if (now.moves !== seen.moves || !now.filling) return;
        if (!answer || now.question?.id !== question.id || question.id in now.typed) return stop(now);
        settle(now, question.id, { status: "answered", answer, source: names.join(", ") });
        owe(now);
        now.filling.left--;
    });
}

/** Shows what is looked up as it is, one change after the other. */
function showing(
    desk: Desk,
    key: InterviewKey,
    id: string,
    put: (now: State, steps: AssistantStep[]) => void,
) {
    let steps: AssistantStep[] = [];
    let kept: Promise<unknown> = Promise.resolve();
    return {
        onStep(step: AssistantStep) {
            const known = steps.some((own) => own.id === step.id);
            const now = known ? steps.map((own) => (own.id === step.id ? step : own)) : [...steps, step];
            steps = now;
            kept = kept
                .then(() => changeStored(desk.db, key, id, (state) => put(state, now)))
                .catch((error: unknown) => logger.error("interview: a look-up was not kept", { error }));
        },
        settled: () => kept,
    };
}

async function choose(desk: Desk, key: InterviewKey, state: State) {
    const seen = see(state);
    const { onStep, settled } = showing(desk, key, state.id, (now, steps) => lookedUp(now, seen, steps));
    const input = await soFar(desk, key, state);
    const next = await runAgent(desk, "nextStep", (agent, options) =>
        agent.nextStep(input, { ...options, onStep, signal: AbortSignal.timeout(THINK_AT_MOST_MS) }),
    );
    await settled();
    await changeStored(desk.db, key, state.id, (now) => decide(now, seen, next));
}

async function listen(desk: Desk, key: InterviewKey, state: State) {
    const { id, text } = unheard(state)!;
    const seen = see(state);
    const { onStep, settled } = showing(desk, key, state.id, (now, steps) => lookedUpFor(now, id, steps));
    const input = await soFar(desk, key, state);
    const heard = await runAgent(desk, "listen", (agent, options) =>
        agent.listen(
            { ...input, question: state.question, said: text },
            { ...options, onStep, signal: AbortSignal.timeout(THINK_AT_MOST_MS) },
        ),
    );
    await settled();
    await changeStored(desk.db, key, state.id, (now) => takeIn(now, id, seen, heard));
}

/** Does the next thing the interview waits for; false when there is nothing. */
async function work(desk: Desk, key: InterviewKey): Promise<boolean> {
    const state = await loadState(desk.db, key);
    if (!state) return false;
    const seen = see(state);
    const remark = unheard(state);
    try {
        if (state.reading.length) await read(desk, key, state);
        else if (remark) await listen(desk, key, state);
        else if (state.owed) await choose(desk, key, state);
        else if (state.filling) await fill(desk, key, state);
        else return false;
    } catch (error) {
        logger.error("agent: the interview stopped", { error });
        await changeStored(desk.db, key, state.id, (now) => {
            if (state.reading.length)
                return haveRead(now, new Map(state.reading.map(({ key }) => [key, null])));
            if (remark) return takeIn(now, remark.id, seen, null);
            if (state.filling && !state.owed) now.unread = state.filling.names;
            fail(now, seen);
        });
    }
    return true;
}

/** The interviews this process is working on; `again` when something was asked for meanwhile. */
const working = new Map<string, { again: boolean }>();

/**
 * Reads the files and finds the next question, after the request that needs it. What is left to do is in the stored
 * interview, so whoever opens it after a restart sets it going again.
 */
export function think(desk: Desk, key: InterviewKey) {
    const id = idOf(key);
    const running = working.get(id);
    if (running) return void (running.again = true);
    const run = { again: true };
    working.set(id, run);
    const all = async () => {
        try {
            while (run.again) {
                run.again = false;
                while (await work(desk, key));
            }
        } finally {
            working.delete(id);
        }
        draftSoon(desk, key, 0);
    };
    all().catch((error: unknown) => logger.error("interview: nothing could be kept", { error }));
}
