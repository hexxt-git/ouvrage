import { TRPCError } from "@trpc/server";
import { z } from "zod";
import type { Agent, SitePage } from "@ouvrage/agent";
import { LOCALES, websiteSchema, type Locale, type SiteCard } from "@ouvrage/shared";
import { runAgent } from "../agent-runs.js";
import { publish } from "../live.js";
import { logger } from "../logger.js";
import type { Website } from "../providers/website.js";
import type { Db } from "../store/db.js";
import { addResearchPage, findResearch, settleResearch, startResearch } from "../store/research.js";
import { protectedProcedure, router } from "../trpc.js";

const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");

/** The company's name, as near as its first page gives it: the part of the title that looks like the address. */
export function nameOf({ url, title, siteName }: SitePage): string {
    if (siteName) return siteName.slice(0, 120);
    const host = hostOf(url)
        .split(".")[0]!
        .replace(/[^\p{L}\p{N}]/gu, "");
    const parts = title.split(/\s+[-–—|·:»]\s+|\s*[|»]\s*/).filter(Boolean);
    const plain = (part: string) =>
        part
            .normalize("NFD")
            .replace(/[^\p{L}\p{N}]/gu, "")
            .toLowerCase();
    const like = parts.find((part) => plain(part).includes(host) || host.includes(plain(part) || "\0"));
    return (like ?? host.charAt(0).toUpperCase() + host.slice(1)).slice(0, 120);
}

async function research(
    { db, agent, website, userId }: { db: Db; agent: Agent; website: Website; userId: string },
    id: string,
    url: string,
    locale: Locale,
) {
    const tell = () => publish(db, { userIds: [userId], event: { type: "research.changed" } });
    const open = async (address: string) => {
        const page = await website.open(address);
        if (page) {
            await addResearchPage(db, id, page.title || new URL(page.url).pathname);
            await tell();
        }
        return page;
    };
    try {
        const site = await open(url);
        if (!site) throw new Error("the website can't be opened");
        if (!site.text && !site.description) throw new Error("the website has no text to read");
        const company = await runAgent({ db, agent, organizationId: null }, "research", (agent, options) =>
            agent.research({ locale, site, open }, options),
        );
        await settleResearch(db, id, { ...company, name: company.name || nameOf(site) });
    } catch (error) {
        logger.warn("research: no result", { error, host: hostOf(url) });
        await settleResearch(db, id, null);
    }
    await tell();
}

/** What a company's website says of it, found while its first admin answers the rest of onboarding. */
export const researchRouter = router({
    /** The site's icon and title, at once. */
    look: protectedProcedure
        .input(z.object({ website: websiteSchema }))
        .query(async ({ ctx, input }): Promise<SiteCard> => {
            const page = await ctx.website.open(input.website);
            if (!page) throw new TRPCError({ code: "NOT_FOUND", message: "The website can't be opened." });
            const name = nameOf(page);
            return {
                url: page.url,
                name,
                title: page.title || name,
                icon: await ctx.website.icon(page.icons),
            };
        }),

    /** Answers at once; the agent reads on. */
    start: protectedProcedure
        .meta({ audit: false })
        .input(z.object({ website: websiteSchema, locale: z.enum(LOCALES) }))
        .mutation(async ({ ctx, input: { website, locale } }) => {
            const known = await findResearch(ctx.db, ctx.userId, website);
            if (known && known.status !== "failed") return;
            const id = await startResearch(ctx.db, ctx.userId, website);
            void research(ctx, id, website, locale).catch((error: unknown) =>
                logger.error("research: no outcome kept", { error }),
            );
        }),

    result: protectedProcedure
        .input(z.object({ website: websiteSchema }))
        .query(({ ctx, input }) => findResearch(ctx.db, ctx.userId, input.website)),
});
