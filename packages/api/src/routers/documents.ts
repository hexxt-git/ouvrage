import { samples } from "../samples.js";
import { organizationProcedure, router } from "../trpc.js";

export const documentsRouter = router({
    /** The documents edited last. None are stored yet. */
    recent: organizationProcedure.query(() => samples.documents()),
});
