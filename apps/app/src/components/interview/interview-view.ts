const PANELS = ["needs", "draft"] as const;
export type InterviewPanelName = (typeof PANELS)[number];

/**
 * What an interview shows, kept in the URL: the answer being corrected, by question id, and which side of
 * the second panel is up. No panel means the latest one, and on a narrow window the questions.
 */
export type InterviewView = { edit?: string; panel?: InterviewPanelName };

export const validateInterviewView = (search: Record<string, unknown>): InterviewView => ({
    edit: typeof search.edit === "string" && search.edit ? search.edit : undefined,
    panel: PANELS.find((panel) => panel === search.panel),
});
