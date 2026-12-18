import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
    createProjectSchema,
    PROJECT_STATUSES,
    RECENT_PROJECTS,
    type ProjectDetails,
    type ProjectStatus,
} from "@ouvrage/shared";
import { audit } from "../audit.js";
import { openScripted } from "../interview/script.js";
import { openState } from "../interview/state.js";
import { loadState } from "../interview/stored.js";
import { publish } from "../live.js";
import type { Samples } from "../samples.js";
import { memberUserIds } from "../store/organizations.js";
import { findProject, insertProject, projectCounts, projectPage } from "../store/projects.js";
import { projectTasks } from "../tasks.js";
import { organizationProcedure, router } from "../trpc.js";

/** The samples matching a search; they follow the stored projects. */
const matching = (samples: Samples, search = "") => {
    const needle = search.toLowerCase();
    return samples
        .projects()
        .filter(({ name, client }) => `${name}\n${client}`.toLowerCase().includes(needle));
};

export const projectsRouter = router({
    /** A page of the projects, with how many there are per status under the same search. `running` leaves out the complete ones. */
    list: organizationProcedure
        .input(
            z.object({
                status: z.enum(PROJECT_STATUSES).optional(),
                running: z.boolean().default(false),
                search: z.string().trim().max(200).optional(),
                cursor: z.uuid().nullish(),
            }),
        )
        .query(async ({ ctx, input: { status, running, search, cursor } }) => {
            const [page, count] = await Promise.all([
                projectPage(ctx.db, ctx.organizationId, { status, running, search, cursor }),
                projectCounts(ctx.db, ctx.organizationId, search),
            ]);
            const found = matching(ctx.samples, search);
            const counts = Object.fromEntries(
                PROJECT_STATUSES.map((item) => [
                    item,
                    found.filter((project) => project.status === item).length + count.found(item),
                ]),
            ) as Record<ProjectStatus, number>;
            const tail = page.next
                ? []
                : found.filter(
                      (project) =>
                          (!status || project.status === status) &&
                          !(running && project.status === "complete"),
                  );
            return {
                entries: [...page.entries, ...tail],
                next: page.next,
                counts,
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
                    documents: [...ctx.samples.written(organizationId, id), ...found.documents],
                    interview: await openScripted(ctx.db, ctx, found),
                };
            const [tasks, state] = await Promise.all([
                projectTasks(ctx.db, organizationId, found, { name, email }),
                loadState(ctx.db, { organizationId, userId, projectId: id }),
            ]);
            return { ...found, tasks, interview: state ? openState(state) : null };
        }),

    /** The newest few, for the sidebar. */
    recent: organizationProcedure.query(async ({ ctx }) => {
        const { entries } = await projectPage(ctx.db, ctx.organizationId, { limit: RECENT_PROJECTS });
        return [...entries, ...ctx.samples.projects()]
            .slice(0, RECENT_PROJECTS)
            .map(({ id, name }) => ({ id, name }));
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
                await publish(tx, {
                    userIds: await memberUserIds(tx, ctx.organizationId),
                    event: { type: "projects.changed", organizationId: ctx.organizationId },
                });
                return created;
            }),
        ),
});
