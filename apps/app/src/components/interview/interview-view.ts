import { FIRST_INTERVIEW } from "@ouvrage/shared";

const PANELS = ["needs", "draft"] as const;
export type InterviewPanelName = (typeof PANELS)[number];

/**
 * What an interview shows, kept in the URL: the answer being corrected, by question id, and which side of
 * the second panel is up. No panel means the latest one, and on a narrow window the questions.
 */
export type InterviewView = {
    /** Which document being prepared; the page gives a new one its id. */
    interview?: string;
    edit?: string;
    panel?: InterviewPanelName;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const validateInterviewView = (search: Record<string, unknown>): InterviewView => ({
    interview: [search.interview].find(
        (id): id is string => typeof id === "string" && (id === FIRST_INTERVIEW || UUID.test(id)),
    ),
    edit: typeof search.edit === "string" && search.edit ? search.edit : undefined,
    panel: PANELS.find((panel) => panel === search.panel),
});
