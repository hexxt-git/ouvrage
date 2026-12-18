import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { ASSISTANT_REQUEST_MAX, type AssistantMessage } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { IconButton } from "@ouvrage/ui/icon-button";
import { RichText } from "@/components/common/rich-text/rich-text";
import { Musing } from "@/components/common/musing";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { goToChange, useReview } from "./review";
import type { Answering, Question } from "./use-document";

/** The passage a request is about. `at` goes up each time one is picked, so the composer takes the focus again. */
export type Subject = {
    quote: string | null;
    section: string | null;
    /** The request says what a new image shows. */
    draw: boolean;
    at: number;
};

/** A picked image goes along as Markdown, and is named by its caption. */
const usePassage = () => {
    const { t } = useTranslation();
    return (quote: string) =>
        quote.replace(/!\[([^\]]*)\]\([^)]*\)/g, (_, caption: string) => caption || t("editor.blocks.image"));
};

/** What was asked and answered, the newest at the bottom, which stays in view. */
export function Conversation({
    editor,
    messages,
    answering,
    onRetry,
    className,
}: {
    editor: Editor;
    messages: AssistantMessage[];
    answering: Answering | null;
    onRetry: (question: Question) => void;
    className?: string;
}) {
    const { t } = useTranslation();
    const list = useRef<HTMLDivElement>(null);
    const length = messages.length + (answering?.answer.length ?? 0) + (answering ? 1 : 0);
    useEffect(() => {
        list.current!.scrollTop = list.current!.scrollHeight;
    }, [length]);
    return (
        <div
            ref={list}
            role="log"
            aria-label={t("editor.conversation")}
            className={cn("relative flex flex-col gap-4 overflow-y-auto", className)}
        >
            {messages.map((message) =>
                message.from === "person" ? (
                    <Asked key={message.id} text={message.text} quote={message.quote} />
                ) : (
                    <Answer key={message.id} text={message.text}>
                        <EditsNote editor={editor} edits={message.edits} />
                    </Answer>
                ),
            )}
            {answering && (
                <>
                    <Asked text={answering.text} quote={answering.quote} />
                    {answering.failed ? (
                        <div className="flex items-center justify-between gap-3">
                            <p role="alert" className="text-sm font-medium text-danger">
                                {t(answering.failed === "off" ? "editor.askOff" : "editor.askFailed")}
                            </p>
                            {answering.failed === "failed" && (
                                <Button
                                    variant="outline"
                                    className="h-8 px-3 text-sm tracking-normal"
                                    onClick={() => onRetry(answering)}
                                >
                                    {t("editor.askAgain")}
                                </Button>
                            )}
                        </div>
                    ) : (
                        <>
                            {answering.answer && <Answer text={answering.answer} />}
                            {(answering.drawing || !answering.answer) && (
                                <Musing
                                    key={answering.drawing ? "draw" : "think"}
                                    about={answering.drawing ? "draw" : "think"}
                                    label={t(answering.drawing ? "editor.drawing" : "editor.reading")}
                                />
                            )}
                        </>
                    )}
                </>
            )}
        </div>
    );
}

const Asked = ({ text, quote }: { text: string; quote: string | null }) => {
    const passage = usePassage();
    return (
        <div className="flex max-w-[88%] shrink-0 flex-col gap-1.5 self-end rounded-card bg-graphite px-3.5 py-2.5 text-surface">
            {quote && (
                <span className="line-clamp-2 border-s-2 border-current/40 ps-2 text-[13px] leading-4.5 opacity-75">
                    {passage(quote)}
                </span>
            )}
            <RichTextView
                markdown={text}
                className="font-display text-sm leading-5 font-medium [&_.tag]:bg-current/15 [&_.tag]:text-inherit [&_a]:text-inherit"
            />
        </div>
    );
};

const Answer = ({ text, children }: { text: string; children?: ReactNode }) => (
    <div className="flex shrink-0 flex-col items-start gap-2.5">
        <RichTextView markdown={text} className="text-[15px] leading-5.5 text-pretty text-ink" />
        {children}
    </div>
);

/** What became of the edits that came with an answer, and the way to those still waiting in the text. */
function EditsNote({ editor, edits }: { editor: Editor; edits: AssistantMessage["edits"] }) {
    const { t } = useTranslation();
    const { changes } = useReview(editor);
    if (!edits.length) return null;
    const waiting = changes.filter((change) =>
        change.edits.some(({ id }) => edits.some((edit) => edit.id === id)),
    );
    if (waiting.length)
        return (
            <Button
                variant="outline"
                className="h-8.5 bg-surface px-3 text-sm tracking-normal"
                onClick={() => goToChange(editor, waiting[0]!.id)}
            >
                {t("editor.seeChanges", { count: waiting.length })}
            </Button>
        );
    const accepted = edits.filter(({ state }) => state === "accepted").length;
    return (
        <p className="font-display text-[13px] font-medium text-muted">
            {accepted === edits.length
                ? t("editor.allAccepted", { count: accepted })
                : accepted
                  ? t("editor.someAccepted", { accepted, count: edits.length })
                  : t("editor.noneAccepted", { count: edits.length })}
        </p>
    );
}

/** Requests that suit this document, one press each. */
export function SuggestedRequests({
    requests,
    onAsk,
    className,
}: {
    requests: string[];
    onAsk: (text: string) => void;
    className?: string;
}) {
    const { t } = useTranslation();
    if (!requests.length) return null;
    return (
        <ul aria-label={t("editor.suggested")} className={cn("flex flex-col font-display", className)}>
            {requests.map((text) => (
                <li key={text} className="border-b border-table-line last:border-b-0">
                    <BaseButton
                        onClick={() => onAsk(text)}
                        className="w-full cursor-pointer rounded-button px-2 py-2.5 text-start text-sm leading-5 font-semibold text-ink-soft outline-none transition-colors hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {text}
                    </BaseButton>
                </li>
            ))}
        </ul>
    );
}

/** Where requests are written. Enter sends; a picked passage goes along until it is taken off. */
export function Composer({
    locked,
    subject,
    busy,
    onClearSubject,
    onAsk,
    onStop,
    className,
}: {
    /** The document can't be changed, so there are only questions to ask. */
    locked: boolean;
    subject: Subject | null;
    busy: boolean;
    onClearSubject: () => void;
    onAsk: (question: Question) => void;
    onStop: () => void;
    className?: string;
}) {
    const { t } = useTranslation();
    const [text, setText] = useState("");
    const form = useRef<HTMLFormElement>(null);
    const passage = usePassage();
    const at = subject?.at;
    const draws = subject?.draw && !locked;
    useEffect(() => {
        if (at) form.current!.querySelector<HTMLElement>("[role=textbox]")!.focus({ preventScroll: true });
    }, [at]);

    function send() {
        if (!text.trim() || busy) return;
        const asked = text.trim();
        onAsk({
            text: draws
                ? t("editor.drawRequest", { text: asked, interpolation: { escapeValue: false } })
                : asked,
            quote: subject?.quote ?? null,
            section: subject?.section ?? null,
        });
        setText("");
        onClearSubject();
    }
    return (
        <form
            ref={form}
            onSubmit={(event) => {
                event.preventDefault();
                send();
            }}
            className={cn(
                "flex flex-col rounded-card border border-edge bg-surface transition-colors focus-within:border-ring/50",
                className,
            )}
        >
            {subject && (subject.quote || draws) && (
                <div className="mx-2 mt-2 flex items-center gap-1 rounded-button bg-band ps-3">
                    <p
                        className="min-w-0 flex-1 truncate text-[13px] leading-4.5 text-ink-soft"
                        title={subject.quote ? passage(subject.quote) : undefined}
                    >
                        {subject.quote
                            ? passage(subject.quote)
                            : subject.section
                              ? t("editor.newImageIn", { section: subject.section })
                              : t("editor.newImage")}
                    </p>
                    <IconButton
                        icon="add"
                        iconClassName="rotate-45"
                        label={t(subject.quote ? "editor.withoutPassage" : "editor.withoutImage")}
                        side="top"
                        className="size-8"
                        onClick={onClearSubject}
                    />
                </div>
            )}
            <div className="flex items-end">
                <RichText
                    bare
                    aria-label={t(locked ? "editor.question" : "editor.request")}
                    placeholder={t(
                        locked
                            ? "editor.question"
                            : draws
                              ? "editor.drawWhat"
                              : subject?.quote
                                ? "editor.requestAbout"
                                : "editor.request",
                    )}
                    maxLength={ASSISTANT_REQUEST_MAX}
                    value={text}
                    onValueChange={setText}
                    onEnter={send}
                    className="max-h-40 min-h-11 min-w-0 flex-1 px-3.5 py-3 font-display text-sm leading-5 font-medium"
                />
                {busy ? (
                    <IconButton
                        icon="stop"
                        side="top"
                        label={t("editor.stop")}
                        className="m-1.5 size-8 bg-hover text-ink"
                        onClick={onStop}
                    />
                ) : (
                    <IconButton
                        icon="arrow-up"
                        side="top"
                        type="submit"
                        label={t("editor.send")}
                        disabled={!text.trim()}
                        focusableWhenDisabled
                        className="m-1.5 size-8 bg-ink text-surface hover:bg-ink/85 hover:text-surface data-disabled:bg-hover data-disabled:text-muted data-disabled:opacity-100"
                    />
                )}
            </div>
        </form>
    );
}
