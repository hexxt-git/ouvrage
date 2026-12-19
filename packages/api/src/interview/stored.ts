import type { Agent } from "@ouvrage/agent";
import type { Locale } from "@ouvrage/shared";
import type { DataSource } from "typeorm";
import { publish } from "../live.js";
import { tellQuestions } from "../tell.js";
import type { Email } from "../providers/email.js";
import type { Storage } from "../providers/storage.js";
import type { Website } from "../providers/website.js";
import type { Samples } from "../samples.js";
import type { Db } from "../store/db.js";
import {
    idOf,
    interviewState,
    lockInterview,
    saveInterviewState,
    userIdsOf,
    type InterviewKey,
} from "../store/interviews.js";
import type { SessionUser } from "../trpc.js";
import { isWaiting, newState, type State } from "./state.js";

/** What works on an interview, during a request or after it. */
export type Desk = {
    db: DataSource;
    agent: Agent;
    storage: Storage;
    email: Email;
    website: Website;
    samples: Samples;
    organizationId: string;
    userId: string;
    session: { user: SessionUser };
};

export { idOf };

export async function loadState(db: Db, key: InterviewKey): Promise<State | undefined> {
    const state = await interviewState<State>(db, key);
    return state?.heldBy === "agent" ? state : undefined;
}

/** Those a question waits for, beside the question it is. */
const waitedFor = (state: State | undefined) =>
    (state?.steps ?? [])
        .filter(isWaiting)
        .flatMap(({ sent, assignees }) =>
            assignees.map(({ email }) => ({ email, at: `${sent!.id} ${email}` })),
        );

/** Tells whose interview it is, and those who have one question more or less to answer. */
export async function tell(tx: Db, key: InterviewKey, before?: State, after?: State) {
    const [old, now] = [waitedFor(before), waitedFor(after)];
    const emails = [
        ...old.filter(({ at }) => !now.some((item) => item.at === at)),
        ...now.filter(({ at }) => !old.some((item) => item.at === at)),
    ].map(({ email }) => email);
    const others = emails.length ? await userIdsOf(tx, key.organizationId, emails) : [];
    const { organizationId, projectId } = key;
    await publish(tx, {
        userIds: [...new Set([key.userId, ...others])],
        event: { type: "interview.changed", organizationId, projectId },
    });
}

async function change(
    db: DataSource,
    key: InterviewKey,
    open: (stored: State | undefined) => State | undefined,
    act: (state: State) => void | State,
    quiet: boolean,
): Promise<State | null> {
    return db.transaction(async (tx) => {
        await lockInterview(tx, key);
        const state = open(await loadState(tx, key));
        if (!state) return null;
        const before = structuredClone(state);
        const after = act(state) ?? state;
        await saveInterviewState(tx, key, after);
        if (!quiet) {
            await tell(tx, key, before, after);
            if (after.documentId) await tellQuestions(tx, key.organizationId, after.documentId);
        }
        return after;
    });
}

/** Changes the person's interview, one change at a time, or begins it. `quiet` tells nobody. */
export const changeOwn = async (
    db: DataSource,
    key: InterviewKey,
    locale: Locale,
    act: (state: State) => void | State,
    quiet = false,
) => (await change(db, key, (stored) => stored ?? newState(locale), act, quiet))!;

/** Changes the interview `id` from outside the person's requests; null when it is finished or was started over. */
export const changeStored = (
    db: DataSource,
    key: InterviewKey,
    id: string,
    act: (state: State) => void,
    quiet = false,
) => change(db, key, (stored) => (stored?.id === id ? stored : undefined), act, quiet);
