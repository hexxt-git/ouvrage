/**
 * Every action the workspace log records, as `area.action`. Each one needs a `logs.actions` string
 * in both languages, and each area a `logs.areas` one.
 */
export const LOG_ACTIONS = [
    "account.signedIn",
    "account.signedOut",
    "workspace.created",
    "workspace.renamed",
    "workspace.profileUpdated",
    "workspace.demoOn",
    "workspace.demoOff",
    "project.created",
    "document.created",
    "document.edited",
    "document.submitted",
    "document.approved",
    "document.reopened",
    "document.restored",
    "document.exported",
    "knowledge.added",
    "knowledge.edited",
    "knowledge.removed",
    "team.invited",
    "team.invitationCanceled",
    "team.invitationDeclined",
    "team.joined",
    "team.left",
    "team.removed",
    "team.promoted",
    "team.demoted",
    "team.jobTitleChanged",
] as const;
export type LogAction = (typeof LOG_ACTIONS)[number];

type AreaOf<Action extends string> = Action extends `${infer Area}.${string}` ? Area : never;
export type LogArea = AreaOf<LogAction>;

export const logAreaOf = (action: LogAction) => action.split(".")[0] as LogArea;
export const LOG_AREAS = [...new Set(LOG_ACTIONS.map(logAreaOf))];

export const LOG_PAGE_SIZE = 50;
