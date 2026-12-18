import { useTranslation } from "react-i18next";
import { cn } from "@ouvrage/ui/cn";
import { Composer, Conversation, SuggestedRequests } from "./conversation";
import type { Desk } from "./use-desk";

/** The conversation with the assistant, its suggestions and where to write, from top to bottom. */
export function AssistantPanel({ desk }: { desk: Desk }) {
    const { t } = useTranslation();
    const { document, editor, answering, subject } = desk;
    const { messages } = document;
    const started = messages.length > 0 || answering !== null;
    const asked = new Set([answering?.text, ...messages.map(({ text }) => text)]);
    const requests = document.suggestions.filter((text) => !asked.has(text)).slice(0, started ? 2 : 4);
    return (
        <section aria-label={t("editor.assistant")} className="flex min-h-0 flex-1 flex-col pt-3">
            <Conversation
                editor={editor}
                messages={messages}
                answering={answering}
                onRetry={desk.ask}
                className="min-h-0 flex-1 px-5 pt-2 pb-4"
            />
            {!answering && !subject?.quote && desk.editable && (
                <SuggestedRequests
                    requests={requests}
                    onAsk={desk.askFor}
                    className={cn(
                        "shrink-0 px-3 pb-2",
                        started && "mx-3 border-t border-table-line px-0 pt-1",
                    )}
                />
            )}
            <Composer
                locked={!desk.editable}
                subject={subject}
                busy={answering !== null && !answering.failed}
                onClearSubject={desk.clearSubject}
                onAsk={desk.ask}
                onStop={desk.stop}
                className="mx-4 mb-4 shrink-0"
            />
        </section>
    );
}
