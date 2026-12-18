import { on } from "node:events";
import type { LiveEnvelope, LiveEvent } from "@ouvrage/shared";
import { liveBus } from "../live.js";
import { protectedProcedure, router } from "../trpc.js";

export const liveRouter = router({
    /**
     * Everything that changes for this user, as it happens: one stream per tab, whatever pages are
     * open. The filter is the authorization; an id in an event is never a capability.
     */
    events: protectedProcedure.subscription(async function* ({ ctx, signal }): AsyncGenerator<LiveEvent> {
        for await (const [envelope] of on(liveBus, "envelope", { signal })) {
            const { userIds, event } = envelope as LiveEnvelope;
            if (userIds.includes(ctx.userId)) yield event;
        }
    }),
});
