import { useTranslation } from "react-i18next";
import { IconButton } from "@ouvrage/ui/icon-button";
import { requestKey } from "@/libs/unsent";
import { ChatIssues } from "./chat-issues";
import { ChatQuestions } from "./chat-questions";
import { Composer, Conversation } from "./conversation";
import type { Desk } from "./use-desk";

/** The conversation with the assistant, then what is left to settle and where to write. */
export function AssistantPanel({
    desk,
    onClose,
}: {
    desk: Desk;
    /** Set while it covers the text. */ onClose?: () => void;
}) {
    const { t } = useTranslation();
    const { document, answering, subject } = desk;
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
                desk={desk}
                messages={document.messages}
                answering={answering}
                onRetry={desk.ask}
                onSettle={desk.settleEdits}
                questions={desk.editable ? desk.questions : null}
                className="min-h-0 flex-1 px-5 pt-5 pb-5"
            />
            <div className="mx-4 mb-4 shrink-0 rounded-card border border-edge bg-surface transition-colors has-[[role=textbox]:focus]:border-ring/50">
                {desk.editable && <ChatQuestions desk={desk} />}
                <ChatIssues desk={desk} onOpen={onClose} />
                <Composer
                    draftKey={requestKey(document.id)}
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
