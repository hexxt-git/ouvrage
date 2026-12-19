import type { InterviewSoFar } from "@ouvrage/agent";
import { withoutPendingImages, type AssistantStep, type DraftPreviewSection } from "@ouvrage/shared";
import { runAgent } from "../agent-runs.js";
import { background } from "../background.js";
import { imageShelf } from "../images.js";
import { logger } from "../logger.js";
import type { InterviewKey } from "../store/interviews.js";
import { textsOf } from "./files.js";
import { answered, askedOf, filesOf, notedIn, shown as stepsShown, unheard, type State } from "./state.js";
import { changeStored, idOf, loadState, type Desk } from "./stored.js";

/** Enough answers for an idea of the whole. */
const DRAFT_AFTER = 8;
/** An answer being corrected changes with every key. */
const DRAFT_REST_MS = 3000;
const WRITE_AT_MOST_MS = 6 * 60_000;

export async function soFar(desk: Desk, { projectId }: InterviewKey, state: State): Promise<InterviewSoFar> {
    const [about, files] = await Promise.all([
        background(desk, projectId, state.locale),
        textsOf(desk, filesOf(state)),
    ]);
    const { title, kind, needs } = state;
    return {
        ...about,
        asked: askedOf(state),
        remarks: notedIn(state),
        title,
        kind,
        needs,
        files,
        offered: state.offered,
        enough: state.enough,
        kept: [
            ...(state.putAgain ?? []),
            ...stepsShown(state)
                .filter(({ assignees }) => assignees.length)
                .map(({ question }) => question.id),
        ],
    };
}

async function write(desk: Desk, key: InterviewKey, waiting: boolean) {
    const state = await loadState(desk.db, key);
    if (!state?.title || !state.kind || state.drafted === state.revision) return;
    const { id, title, kind, revision } = state;
    const previous =
        (state.drafted !== null &&
            state.draft?.map((section) => ({
                ...section,
                markdown: withoutPendingImages(section.markdown),
            }))) ||
        null;
    const steps: AssistantStep[] = [];
    let sections: DraftPreviewSection[] = previous ?? [];
    let shown: Promise<unknown> = Promise.resolve();
    const keep = (draft: DraftPreviewSection[]) => {
        shown = shown
            .then(() => changeStored(desk.db, key, id, (now) => void (now.draft = draft)))
            .catch((error: unknown) => logger.error("interview: a section was not kept", { error }));
    };
    try {
        const input = await soFar(desk, key, state);
        const draft = await runAgent(desk, "write", (agent, options) =>
            agent.write(
                {
                    ...input,
                    title,
                    kind,
                    previous,
                    waiting,
                    images: imageShelf(desk.storage, desk.organizationId),
                },
                {
                    ...options,
                    signal: AbortSignal.timeout(WRITE_AT_MOST_MS),
                    onStep: (step) => step.found && steps.push(step),
                    onSection: (section) => {
                        sections = sections.some((own) => own.id === section.id)
                            ? sections.map((own) => (own.id === section.id ? section : own))
                            : [...sections, section];
                        keep(sections);
                    },
                },
            ),
        );
        await shown;
        await changeStored(desk.db, key, id, (now) => {
            now.draft = draft;
            now.draftLookUps = steps;
            now.drafted = revision;
        });
    } catch (error) {
        await shown;
        await changeStored(desk.db, key, id, (now) => void (now.undrafted = revision));
        throw error;
    }
}

/** One draft of an interview is written at a time. */
const writing = new Map<string, Promise<void>>();

/** Writes the draft from the answers as they stand, or waits for the one being written, perhaps from older ones. */
export function writeDraft(
    desk: Desk,
    key: InterviewKey,
    { waiting = false }: { waiting?: boolean } = {},
): Promise<void> {
    const id = idOf(key);
    const current = writing.get(id) ?? write(desk, key, waiting).finally(() => writing.delete(id));
    writing.set(id, current);
    return current;
}

const isDue = (state: State | undefined) =>
    Boolean(
        state?.title &&
        !state.documentId &&
        state.kind &&
        !state.owed &&
        !state.reading.length &&
        !unheard(state) &&
        (state.enough || answered(state) >= DRAFT_AFTER) &&
        state.drafted !== state.revision &&
        state.undrafted !== state.revision,
    );

const resting = new Map<string, NodeJS.Timeout>();

/** For whoever only looks at the interview: sets going what a restart cut off, and postpones nothing. */
export function resumeDraft(desk: Desk, key: InterviewKey) {
    const id = idOf(key);
    if (!resting.has(id) && !writing.has(id)) draftSoon(desk, key);
}

/** Writes the draft again once nothing has changed for `rest`, if there are answers it doesn't have yet. */
export function draftSoon(desk: Desk, key: InterviewKey, rest = DRAFT_REST_MS) {
    const id = idOf(key);
    clearTimeout(resting.get(id));
    const draft = async () => {
        resting.delete(id);
        if (!isDue(await loadState(desk.db, key))) return;
        await writeDraft(desk, key);
        if (isDue(await loadState(desk.db, key))) draftSoon(desk, key);
    };
    resting.set(
        id,
        setTimeout(() => {
            draft().catch((error: unknown) => logger.error("agent: the draft failed", { error }));
        }, rest).unref(),
    );
}
