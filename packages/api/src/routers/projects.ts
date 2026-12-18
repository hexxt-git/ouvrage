import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
    createProjectSchema,
    PROJECT_STATUSES,
    projectPeopleSchema,
    RECENT_PROJECTS,
    updateProjectSchema,
    type LogAction,
    type ProjectDetails,
    type ProjectStatus,
} from "@ouvrage/shared";
import { audit } from "../audit.js";
import { openScripted } from "../interview/script.js";
import { openState } from "../interview/state.js";
import { loadState } from "../interview/stored.js";
import type { Samples } from "../samples.js";
import { publish } from "../live.js";
import type { Db } from "../store/db.js";
import { memberUserIds } from "../store/organizations.js";
import {
    changeProjectPeople,
    deleteProject,
    findProject,
    insertProject,
    isCreator,
    peopleOf,
    projectCounts,
    projectPage,
    setProjectArchived,
    updateProject,
} from "../store/projects.js";
import { projectTasks } from "../tasks.js";
import { tellDocument, tellProjects } from "../tell.js";
import { mayRemove, organizationProcedure, router, type SessionUser } from "../trpc.js";

/** The samples matching a search; they follow the stored projects. */
const matching = (samples: Samples, search = "", archived = false) => {
    const needle = search.toLowerCase();
    return samples
        .projects(archived)
        .filter(({ name, client }) => `${name}\n${client}`.toLowerCase().includes(needle));
};

/** Refuses what the store refused. */
function allowed<T>(answer: T): Exclude<T, "notFound" | "locked" | "forbidden"> {
    if (answer === "notFound") throw new TRPCError({ code: "NOT_FOUND" });
    if (answer === "forbidden") throw new TRPCError({ code: "FORBIDDEN" });
    if (answer === "locked")
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The project is archived." });
    return answer as Exclude<T, "notFound" | "locked" | "forbidden">;
}

/** Logs a change of a project and tells those who have it or one of its documents open. */
async function record(
    tx: Db,
    { organizationId, session }: { organizationId: string; session: { user: SessionUser } },
    action: LogAction,
    { name, documentIds }: { name: string; documentIds: string[] },
) {
    await audit(tx, { organizationId, actor: session.user, action, subject: name });
    await tellProjects(tx, organizationId);
    for (const documentId of documentIds) await tellDocument(tx, organizationId, documentId);
}

export const projectsRouter = router({
    /**
     * A page of the projects, with how many there are per status, and archived, under the same search. `running`
     * leaves out the complete ones. Those archived are only listed, and then alone, with `archived`.
     */
    list: organizationProcedure
        .input(
            z.object({
                status: z.enum(PROJECT_STATUSES).optional(),
                running: z.boolean().default(false),
                archived: z.boolean().default(false),
                search: z.string().trim().max(200).optional(),
                cursor: z.uuid().nullish(),
            }),
        )
        .query(async ({ ctx, input: { status, running, archived, search, cursor } }) => {
            const [page, count] = await Promise.all([
                projectPage(ctx.db, ctx.organizationId, { status, running, archived, search, cursor }),
                projectCounts(ctx.db, ctx.organizationId, search),
            ]);
            const found = matching(ctx.samples, search);
            const away = matching(ctx.samples, search, true);
            const counts = Object.fromEntries(
                PROJECT_STATUSES.map((item) => [
                    item,
                    found.filter((project) => project.status === item).length + count.found(item),
                ]),
            ) as Record<ProjectStatus, number>;
            const tail = page.next
                ? []
                : (archived ? away : found).filter(
                      (project) =>
                          (!status || project.status === status) &&
                          !(running && project.status === "complete"),
                  );
            return {
                entries: [...page.entries, ...tail],
                next: page.next,
                counts,
                archived: count.archived + away.length,
                total: count.total + ctx.samples.projects().length,
            };
        }),

    get: organizationProcedure
        .input(z.object({ id: z.string().min(1).max(100) }))
        .query(async ({ ctx, input: { id } }): Promise<ProjectDetails> => {
            const { name, email } = ctx.session.user;
            const found = await findProject(ctx.db, ctx.organizationId, id, { name, email }, ctx.samples);
            if (!found) throw new TRPCError({ code: "NOT_FOUND" });
            const { organizationId, userId } = ctx;
            if (ctx.member.demo)
                return {
                    ...found,
                    canRemove:
                        !ctx.samples.project(id, ctx.session.user) &&
                        (ctx.member.role === "admin" || (await isCreator(ctx.db, id, userId))),
                    documents: [...ctx.samples.written(id), ...found.documents],
                    interview: await openScripted(ctx.db, ctx, found),
                };
            const canRemove = ctx.member.role === "admin" || (await isCreator(ctx.db, id, userId));
            if (found.archivedAt) return { ...found, canRemove };
            const [tasks, state] = await Promise.all([
                projectTasks(ctx.db, organizationId, found, { name, email }),
                loadState(ctx.db, { organizationId, userId, projectId: id }),
            ]);
            return { ...found, tasks, canRemove, interview: state ? openState(state) : null };
        }),

    /** The newest few, for the sidebar. */
    recent: organizationProcedure.query(async ({ ctx }) => {
        const { entries } = await projectPage(ctx.db, ctx.organizationId, { limit: RECENT_PROJECTS });
        return [...entries, ...ctx.samples.projects()]
            .slice(0, RECENT_PROJECTS)
            .map(({ id, name }) => ({ id, name }));
    }),

    /** What it is called, whom it is for and what it is about. */
    update: organizationProcedure
        .meta({ audit: "project.edited" })
        .input(updateProjectSchema)
        .mutation(async ({ ctx, input }) => {
            const { id, ...change } = input;
            if (ctx.samples.project(id, ctx.session.user)?.archivedAt) allowed("locked");
            if (ctx.samples.change(id, change)) return;
            await ctx.db.transaction(async (tx) => {
                const changed = allowed(await updateProject(tx, ctx.organizationId, input));
                if (changed.changed) await record(tx, ctx, "project.edited", changed);
            });
        }),

    /** Who works on it: they are who its questions can be sent to. Everyone in the workspace sees it either way. */
    setPeople: organizationProcedure
        .meta({ audit: "project.peopleChanged" })
        .input(projectPeopleSchema)
        .mutation(async ({ ctx, input }) => {
            const { id, add, remove } = input;
            const { db, organizationId } = ctx;
            const { name, email } = ctx.session.user;
            const sample = ctx.samples.project(id, { name, email });
            if (sample) {
                if (sample.archivedAt) allowed("locked");
                const stay = sample.people.filter((person) => !remove.includes(person.email));
                const joining = (await peopleOf(db, organizationId, add)).filter(
                    (person) => !stay.some((other) => other.email === person.email),
                );
                return void ctx.samples.change(id, { people: [...stay, ...joining] });
            }
            await db.transaction(async (tx) => {
                const changed = allowed(await changeProjectPeople(tx, organizationId, input));
                if (changed.changed) await record(tx, ctx, "project.peopleChanged", changed);
            });
        }),

    /** Deletes it for good with its documents. A sample can't be. */
    remove: organizationProcedure
        .meta({ audit: "project.removed" })
        .input(z.object({ id: z.string().min(1).max(100) }))
        .mutation(async ({ ctx, input: { id } }) => {
            await ctx.db.transaction(async (tx) => {
                const gone = allowed(await deleteProject(tx, ctx.organizationId, id, mayRemove(ctx)));
                await record(tx, ctx, "project.removed", gone);
                await publish(tx, {
                    userIds: await memberUserIds(tx, ctx.organizationId),
                    event: { type: "sources.changed", organizationId: ctx.organizationId },
                });
            });
        }),

    create: organizationProcedure
        .meta({ audit: "project.created" })
        .input(createProjectSchema)
        .mutation(async ({ ctx, input }) =>
            ctx.db.transaction(async (tx) => {
                const created = await insertProject(tx, ctx.organizationId, ctx.userId, input);
                await audit(tx, {
                    organizationId: ctx.organizationId,
                    actor: ctx.session.user,
                    action: "project.created",
                    subject: created.name,
                });
                await tellProjects(tx, ctx.organizationId);
                return created;
            }),
        ),

    /** Puts a project away, or brings it back. Nothing in it is lost, and nothing can be changed while it is away. */
    archive: organizationProcedure
        .meta({ audit: ["project.archived", "project.restored"] })
        .input(z.object({ id: z.string().min(1).max(100), archived: z.boolean() }))
        .mutation(async ({ ctx, input: { id, archived } }) => {
            const { organizationId } = ctx;
            if (ctx.samples.archive(id, archived)) return;
            await ctx.db.transaction(async (tx) => {
                const found = await setProjectArchived(tx, organizationId, id, archived);
                if (!found) throw new TRPCError({ code: "NOT_FOUND" });
                if (found.changed)
                    await record(tx, ctx, archived ? "project.archived" : "project.restored", found);
            });
        }),
});
