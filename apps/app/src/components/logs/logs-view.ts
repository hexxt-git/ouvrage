import { LOG_AREAS, type LogArea } from "@ouvrage/shared";

/** What the log shows, kept in the URL. A missing value means everything. */
export type LogsView = { area?: LogArea };

export const validateLogsView = (search: Record<string, unknown>): LogsView => ({
    area: LOG_AREAS.find((area) => area === search.area),
});
