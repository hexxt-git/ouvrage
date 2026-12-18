import { publish } from "./live.js";
import type { Db } from "./store/db.js";
import { insertLog, type NewLog } from "./store/logs.js";
import { memberUserIds } from "./store/organizations.js";

/**
 * Adds an entry to a workspace's log and tells its members. Call it in the transaction of the change
 * it records, so neither is saved without the other.
 */
export async function audit(db: Db, entry: NewLog) {
    await insertLog(db, entry);
    await publish(db, {
        userIds: await memberUserIds(db, entry.organizationId),
        event: { type: "log.added", organizationId: entry.organizationId },
    });
}
