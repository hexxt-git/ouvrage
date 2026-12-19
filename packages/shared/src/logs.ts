/**
 * Every action the workspace log records, as `module.action`. Each one needs a `logs.actions` string
 * in both languages, and each module a `logs.modules` one.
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
    "project.edited",
    "project.peopleChanged",
    "project.archived",
    "project.restored",
    "project.removed",
    "document.created",
    "document.edited",
    "document.renamed",
    "document.detailed",
    "document.submitted",
    "document.approved",
    "document.reopened",
    "document.restored",
    "document.exported",
    "document.removed",
    "knowledge.added",
    "knowledge.edited",
    "knowledge.removed",
    "audit.created",
    "audit.confirmed",
    "audit.removed",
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

type ModuleOf<Action extends string> = Action extends `${infer Module}.${string}` ? Module : never;
export type LogModule = ModuleOf<LogAction>;

export const logModuleOf = (action: LogAction) => action.split(".")[0] as LogModule;
export const LOG_MODULES = [...new Set(LOG_ACTIONS.map(logModuleOf))];

export const LOG_PAGE_SIZE = 50;
