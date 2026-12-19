import type { AssistantAction, AssistantMessage } from "@ouvrage/shared";

/** What was said, with what came beside the words: a later request may be about it. */
function wordsOf({ text, files, edits, actions = [], comparison }: AssistantMessage): string {
    const named = (action: AssistantAction) =>
        action.type === "open"
            ? `open "${action.document.title}" with: ${action.prompt}`
            : action.type === "create" || action.type === "note"
              ? `${action.type} "${action.title}"`
              : action.type === "detail"
                ? `set ${action.field} to ${action.value}`
                : action.type;
    return [
        text,
        ...(files ? [`[files: ${files.map(({ name }) => name).join(", ")}]`] : []),
        ...(edits.length
            ? [`[changes proposed: ${edits.map(({ section, state }) => `"${section}" ${state}`).join("; ")}]`]
            : []),
        ...(actions.length ? [`[buttons offered: ${actions.map(named).join("; ")}]`] : []),
        ...(comparison
            ? [
                  `[compared with ${comparison.documents.map(({ title }) => title).join(", ")}: ${comparison.findings.map(({ type, summary }) => `${type}: ${summary}`).join("; ") || "nothing found"}]`,
              ]
            : []),
    ].join(" ");
}

/** The conversation about a document as the agent reads it. */
export const saidIn = (messages: AssistantMessage[]) =>
    messages.map((message) => ({ from: message.from, text: wordsOf(message) }));
