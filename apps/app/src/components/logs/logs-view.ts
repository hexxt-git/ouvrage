import { LOG_MODULES, type LogModule } from "@ouvrage/shared";

/** What the log shows, kept in the URL. A missing value means everything. */
export type LogsView = { module?: LogModule };

export const validateLogsView = (search: Record<string, unknown>): LogsView => ({
    module: LOG_MODULES.find((module) => module === search.module),
});
