import type { ListedInterview, OpenInterview, ProjectDetails } from "@ouvrage/shared";
import type { InterviewState } from "@ouvrage/shared/sample-interview";
import { ownInterviews } from "../store/interviews.js";
import { findProject } from "../store/projects.js";
import { openState, type State } from "./state.js";
import type { Desk } from "./stored.js";

type Reader = Pick<Desk, "db" | "samples" | "organizationId" | "userId" | "session"> & {
    member: { demo: boolean };
};

type Row = { projectId: string; interviewId: string; state: State | InterviewState };

function opened({ samples, member }: Reader, project: ProjectDetails, row: Row): OpenInterview[] {
    const open = member.demo
        ? samples.interview(project, row.state as InterviewState)?.open()
        : "heldBy" in row.state
          ? openState(row.state)
          : null;
    return open ? [{ id: row.interviewId, ...open }] : [];
}

/** The documents the reader is preparing in a project. */
export async function interviewsIn(reader: Reader, project: ProjectDetails): Promise<OpenInterview[]> {
    const rows = await ownInterviews<Row["state"]>(reader.db, reader, reader.member.demo);
    return rows
        .filter(({ projectId }) => projectId === project.id)
        .flatMap((row) => opened(reader, project, row));
}

/** Those of every project that isn't archived. */
export async function allInterviews(reader: Reader): Promise<ListedInterview[]> {
    const { db, organizationId, samples, member } = reader;
    const { name, email } = reader.session.user;
    const rows = await ownInterviews<Row["state"]>(db, reader, member.demo);
    const ids = [...new Set(rows.map(({ projectId }) => projectId))];
    const projects = new Map(
        await Promise.all(
            ids.map(
                async (id) =>
                    [id, await findProject(db, organizationId, id, { name, email }, samples)] as const,
            ),
        ),
    );
    return rows.flatMap((row) => {
        const project = projects.get(row.projectId);
        if (!project || project.archivedAt) return [];
        const { id, name, people } = project;
        return opened(reader, project, row).map((open) => ({ ...open, project: { id, name, people } }));
    });
}
