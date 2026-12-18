import { TASK_LISTS, type TaskList } from "@ouvrage/shared";

/** Which of the project's tasks are listed, kept in the URL. None means those waiting on you. */
export type ProjectView = { tasks?: TaskList };

export const validateProjectView = (search: Record<string, unknown>): ProjectView => ({
    tasks: TASK_LISTS.find((list) => list === search.tasks),
});
