import type { Prepared } from "@ouvrage/agent";
import type { Db } from "../store/db.js";
import { projectInterviews } from "../store/interviews.js";
import { askedOf, notedIn, type State } from "./state.js";

/** What was settled in the interview a document came from, for the agent that looks after it. */
export async function preparedFor(
    db: Db,
    organizationId: string,
    projectId: string,
    documentId: string,
): Promise<Prepared | undefined> {
    const all = await projectInterviews<State>(db, organizationId, projectId);
    const found = all.find(({ state }) => state.heldBy === "agent" && state.documentId === documentId);
    return (
        found && {
            asked: askedOf(found.state).filter(({ status }) => status === "answered"),
            remarks: notedIn(found.state),
        }
    );
}
