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
import { publish } from "../live.js";
import { samples } from "../samples.js";
import { memberUserIds } from "../store/organizations.js";
import { insertProject, projectById, projectCounts, projectPage } from "../store/projects.js";
import { organizationProcedure, router } from "../trpc.js";

/** The samples matching a search; they follow the stored projects. */
const matching = (search = "") => {
    const needle = search.toLowerCase();
    return samples
        .projects()
        .filter(({ name, client }) => `${name}\n${client}`.toLowerCase().includes(needle));
};

/** What every stored project is until its documents can be written. */
const UNSTARTED: ProjectStatus = "notStarted";

export const projectsRouter = router({
    /** A page of the projects, with how many there are per status under the same search. */
    list: organizationProcedure
        .input(
            z.object({
                status: z.enum(PROJECT_STATUSES).optional(),
                search: z.string().trim().max(200).optional(),
                cursor: z.uuid().nullish(),
            }),
        )
        .query(async ({ ctx, input: { status, search, cursor } }) => {
            const stored = !status || status === UNSTARTED;
            const [page, count] = await Promise.all([
                stored
                    ? projectPage(ctx.db, ctx.organizationId, { search, cursor })
                    : { entries: [], next: null },
                projectCounts(ctx.db, ctx.organizationId, search),
            ]);
            const found = matching(search);
            const counts = Object.fromEntries(
                PROJECT_STATUSES.map((item) => [
                    item,
                    found.filter((project) => project.status === item).length +
                        (item === UNSTARTED ? count.found : 0),
                ]),
            ) as Record<ProjectStatus, number>;
            const tail = page.next ? [] : found.filter((project) => !status || project.status === status);
            return {
                entries: [...page.entries, ...tail],
                next: page.next,
                counts,
                total: count.total + samples.projects().length,
            };
        }),

    get: organizationProcedure
        .input(z.object({ id: z.string().min(1).max(100) }))
        .query(async ({ ctx, input: { id } }): Promise<ProjectDetails> => {
            const { name, email } = ctx.session.user;
            const sample = samples.project(id, { name, email });
            if (sample) return sample;
            const found = z.uuid().safeParse(id).success
                ? await projectById(ctx.db, ctx.organizationId, id)
                : null;
            if (!found) throw new TRPCError({ code: "NOT_FOUND" });
            return found;
        }),

    /** The newest few, for the sidebar. */
    recent: organizationProcedure.query(async ({ ctx }) => {
        const { entries } = await projectPage(ctx.db, ctx.organizationId, { limit: RECENT_PROJECTS });
        return [...entries, ...samples.projects()]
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
