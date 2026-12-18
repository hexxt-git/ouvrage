import type { Person, ProjectDetails, ProjectTask } from "@ouvrage/shared";
import { hasEmail, isWaiting } from "./interview/state.js";
import { sentQuestions } from "./interview/sent.js";
import type { Desk } from "./interview/stored.js";
import { openIssues } from "./store/issues.js";
import { lastDoneTo } from "./store/logs.js";

const DONE_AT_MOST = 30;

/** Questions sent to colleagues: theirs to answer, and on others for whoever sent them. */
async function answers(db: Desk["db"], organizationId: string, projectId: string, me: Person) {
    return (await sentQuestions({ db, organizationId }, projectId)).flatMap(
        ({ from, interviewId, state, step, sent }): ProjectTask[] => {
            const { question, assignees, status } = step;
            const task = {
                id: sent.id,
                type: "answer" as const,
                document: { id: "", title: state.title ?? "", kind: state.kind ?? ("other" as const) },
                count: 1,
                ask: { id: sent.id, interviewId, questionId: question.id, prompt: question.prompt, from },
                summary: "",
                at: new Date(sent.settledAt ?? sent.at),
            };
            const mine = hasEmail(assignees, me.email);
            const asker = from.email === me.email;
            const [person] = assignees;
            if (!person) return [];
            if (isWaiting(step)) {
                if (mine) return [{ ...task, list: "mine", person: me }];
                return asker ? [{ ...task, list: "others", person }] : [];
            }
            if (status !== "answered" || !sent.settledAt || !(mine || asker)) return [];
            return [{ ...task, list: "done", person }];
        },
    );
}

/**
 * The steps someone has to take in a project, as `me` sees them. Approving a document and settling what the review
 * found wait on everyone who works on the project.
 */
export async function projectTasks(
    db: Desk["db"],
    organizationId: string,
    { id, documents, people }: ProjectDetails,
    me: Person,
): Promise<ProjectTask[]> {
    const approved = documents.filter(({ status }) => status === "approved");
    const [asked, issues, approvals] = await Promise.all([
        answers(db, organizationId, id, me),
        openIssues(db, organizationId, { projectId: id }),
        lastDoneTo(
            db,
            organizationId,
            "document.approved",
            approved.map(({ title }) => title),
        ),
    ]);
    const here = hasEmail(people, me.email);
    const theirs = { list: here ? ("mine" as const) : ("others" as const), person: here ? me : people[0]! };
    const about = ({ id, title, kind, updatedAt }: ProjectDetails["documents"][number]) => ({
        document: { id, title, kind },
        count: 0,
        summary: "",
        at: updatedAt,
    });
    const waiting = people.length ? documents.filter(({ status }) => status !== "approved") : [];
    const reviews = waiting
        .filter(({ status }) => status === "review")
        .map((item): ProjectTask => ({ ...about(item), ...theirs, id: `review/${item.id}`, type: "review" }));
    const fixes = waiting.flatMap((item): ProjectTask[] => {
        const own = issues.filter(({ document }) => document.id === item.id);
        const [first] = own;
        if (!first) return [];
        return [
            {
                ...about(item),
                ...theirs,
                id: `fix/${item.id}`,
                type: "fix",
                count: own.length,
                summary: first.summary,
            },
        ];
    });
    const done = approvals.map(({ title, person, at }): ProjectTask => {
        const item = approved.find((document) => document.title === title)!;
        return { ...about(item), id: `approved/${item.id}`, type: "review", list: "done", person, at };
    });
    const isDone = ({ list }: ProjectTask) => list === "done";
    return [
        ...asked.filter((task) => !isDone(task)),
        ...reviews,
        ...fixes,
        ...[...asked.filter(isDone), ...done]
            .sort((a, b) => b.at.getTime() - a.at.getTime())
            .slice(0, DONE_AT_MOST),
    ];
}
