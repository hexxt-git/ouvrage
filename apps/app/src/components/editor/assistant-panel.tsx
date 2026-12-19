import { useTranslation } from "react-i18next";
import { IconButton } from "@ouvrage/ui/icon-button";
import { ChatIssues } from "./chat-issues";
import { ChatQuestions } from "./chat-questions";
import { Composer, Conversation, SuggestedRequests } from "./conversation";
import type { Desk } from "./use-desk";

/** The conversation with the assistant, its suggestions and where to write, from top to bottom. */
export function AssistantPanel({
    desk,
    onClose,
}: {
    desk: Desk;
    /** Set while it covers the text. */ onClose?: () => void;
}) {
    const { t } = useTranslation();
    const { document, editor, answering, subject, offer } = desk;
    const { messages } = document;
    const started = messages.length > 0 || answering !== null;
    const asked = new Set([answering?.text, ...messages.map(({ text }) => text)]);
    const requests = [...(offer ? [offer] : []), ...document.suggestions]
        .filter((text) => !asked.has(text))
        .slice(0, started ? 2 : 4);
    return (
        <section aria-label={t("editor.assistant")} className="flex min-h-0 flex-1 flex-col">
            {onClose && (
                <div className="flex h-11.5 shrink-0 items-center justify-between border-b border-table-line ps-5 pe-2 font-display text-[15px] font-semibold text-ink">
                    {t("editor.assistant")}
                    <IconButton
                        icon="add"
                        iconClassName="rotate-45"
                        label={t("common.close")}
                        className="size-8"
                        onClick={onClose}
                    />
                </div>
            )}
            <Conversation
                editor={editor}
                messages={messages}
                answering={answering}
                onRetry={desk.ask}
                onSettle={desk.settleEdits}
                questions={desk.editable ? desk.questions : null}
                className="min-h-0 flex-1 px-5 pt-5 pb-5"
            />
            <div className="mx-4 mb-4 shrink-0 rounded-card border border-edge bg-surface transition-colors has-[[role=textbox]:focus]:border-ring/50">
                {desk.editable && <ChatQuestions desk={desk} />}
                <ChatIssues desk={desk} onOpen={onClose} />
                {(!answering || answering.failed) && !subject?.quote && desk.editable && (
                    <SuggestedRequests requests={requests} onAsk={desk.askFor} className="mx-2 mt-2" />
                )}
                <Composer
                    locked={!desk.editable}
                    attachable={!document.archived}
                    subject={subject}
                    busy={answering !== null && !answering.failed}
                    onClearSubject={desk.clearSubject}
                    onAsk={desk.ask}
                    onStop={desk.stop}
                />
            </div>
        </section>
    );
}
