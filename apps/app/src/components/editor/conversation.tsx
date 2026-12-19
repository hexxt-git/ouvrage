import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import {
    ASK_FILES_MAX,
    ASSISTANT_REQUEST_MAX,
    READABLE_FILES,
    SOURCE_BYTES_MAX,
    type AssistantMessage,
} from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { FileChips, FileInput, FileInputDropzone, FileInputTrigger } from "@ouvrage/ui/file-input";
import { Icon } from "@ouvrage/ui/icon";
import { IconButton } from "@ouvrage/ui/icon-button";
import { toast } from "@ouvrage/ui/toast";
import { fileSize, fileTypes } from "@/components/interview/inputs/files-input";
import { RichText } from "@/components/common/rich-text/rich-text";
import { Musing } from "@/components/common/musing";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import type { Settle } from "./changes";
import { AskedQuestions } from "./chat-questions";
import { asLink, LookUps } from "./look-ups";
import { ProposedChanges } from "./proposed-changes";
import type { Answering, Question } from "./use-document";
import type { Questions } from "./use-questions";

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
    onSettle,
    questions,
    className,
}: {
    editor: Editor;
    messages: AssistantMessage[];
    answering: Answering | null;
    onRetry: (question: Question) => void;
    onSettle: Settle;
    /** Null when they can't be answered. */
    questions: Questions | null;
    className?: string;
}) {
    const { t } = useTranslation();
    const list = useRef<HTMLDivElement>(null);
    const asking = answering !== null;
    useEffect(() => {
        if (asking) list.current!.scrollTop = 0;
    }, [asking]);
    return (
        <div
            ref={list}
            role="log"
            aria-label={t("editor.conversation")}
            // Reversed, the browser keeps it at its end while it grows, unless the person scrolled up.
            className={cn("relative flex flex-col-reverse overflow-y-auto", className)}
        >
            <div className="mb-auto flex flex-col gap-5">
                {messages.map((message) =>
                    message.from === "person" ? (
                        <Asked
                            key={message.id}
                            text={message.text}
                            quote={message.quote}
                            files={message.files}
                        />
                    ) : (
                        <Answer
                            key={message.id}
                            editor={editor}
                            message={message}
                            onSettle={onSettle}
                            questions={questions}
                        />
                    ),
                )}
                {answering && (
                    <>
                        <Asked
                            text={answering.text}
                            quote={answering.quote}
                            files={answering.files?.map(({ name }) => ({ name, href: null }))}
                        />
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
                                {(answering.answer ||
                                    answering.edits.length > 0 ||
                                    answering.steps.length > 0) && (
                                    <Answer
                                        editor={editor}
                                        message={{ ...answering, text: answering.answer }}
                                        onSettle={onSettle}
                                        questions={questions}
                                    />
                                )}
                                {(answering.drawing ||
                                    (!answering.answer &&
                                        answering.steps.every(({ found }) => found !== null))) && (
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
        </div>
    );
}

const Asked = ({ text, quote, files = [] }: Pick<AssistantMessage, "text" | "quote" | "files">) => {
    const passage = usePassage();
    return (
        <div className="flex max-w-[84%] shrink-0 flex-col gap-1.5 self-end rounded-[18px] rounded-ee-[5px] bg-graphite px-4 py-2.5 text-surface">
            {quote && (
                <span className="line-clamp-2 border-s-2 border-current/40 ps-2 text-[13px] leading-4.5 opacity-75">
                    {passage(quote)}
                </span>
            )}
            <RichTextView
                markdown={text}
                className="font-display text-sm leading-5 font-medium [&_.tag]:bg-current/15 [&_.tag]:text-inherit [&_a]:text-inherit"
            />
            {files.map(({ name, href }, at) => (
                <span
                    key={at}
                    className="flex items-center gap-2 font-display text-[13px] leading-4.5 font-medium"
                >
                    <Icon name="document-text" className="size-4 shrink-0" />
                    {href ? (
                        <RichTextView
                            markdown={asLink({ title: name, href })}
                            className="min-w-0 [&_.tag]:bg-current/15 [&_.tag]:text-inherit"
                        />
                    ) : (
                        <span className="min-w-0 truncate">{name}</span>
                    )}
                </span>
            ))}
        </div>
    );
};

/** An answer, in the order it came: what was looked up, the changes, then the words. */
const Answer = ({
    editor,
    message: { text, edits, steps = [], asked = [] },
    onSettle,
    questions,
}: {
    editor: Editor;
    message: Pick<AssistantMessage, "text" | "edits" | "steps" | "asked">;
    onSettle: Settle;
    questions: Questions | null;
}) => (
    <div className="flex w-full max-w-[94%] shrink-0 flex-col items-start gap-1.5 self-start [&>[data-bubble]:last-child]:rounded-es-[5px]">
        <LookUps steps={steps} />
        <ProposedChanges editor={editor} edits={edits} onSettle={onSettle} />
        {text && (
            <div data-bubble="" className="max-w-full rounded-[18px] bg-hover px-4 py-2.5">
                <RichTextView markdown={text} className="text-[15px] leading-5.5 text-pretty text-ink" />
            </div>
        )}
        <AskedQuestions prompts={asked} questions={questions} />
    </div>
);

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
        <ul
            aria-label={t("editor.suggested")}
            className={cn("relative flex gap-1.5 overflow-x-auto [scrollbar-width:none]", className)}
        >
            {requests.map((text) => (
                <li key={text} className="shrink-0">
                    <Button
                        variant="outline"
                        onClick={() => onAsk(text)}
                        className="h-8 px-2.5 text-[13px] tracking-normal whitespace-nowrap"
                    >
                        {text}
                    </Button>
                </li>
            ))}
        </ul>
    );
}

/** Where requests are written. Enter sends; a picked passage goes along until it is taken off. */
export function Composer({
    locked,
    attachable,
    subject,
    busy,
    onClearSubject,
    onAsk,
    onStop,
    className,
}: {
    /** The document can't be changed, so there are only questions to ask. */
    locked: boolean;
    /** Files can be given with a request. */
    attachable: boolean;
    subject: Subject | null;
    busy: boolean;
    onClearSubject: () => void;
    onAsk: (question: Question) => void;
    onStop: () => void;
    className?: string;
}) {
    const { t, i18n } = useTranslation();
    const [text, setText] = useState("");
    const [files, setFiles] = useState<File[]>([]);
    const form = useRef<HTMLFormElement>(null);
    const passage = usePassage();
    const at = subject?.at;
    const draws = subject?.draw && !locked;
    useEffect(() => {
        if (at) form.current!.querySelector<HTMLElement>("[role=textbox]")!.focus({ preventScroll: true });
    }, [at]);

    const empty = !text.trim() && !files.length;
    function send() {
        if (empty || busy) return;
        const asked = text.trim() || t("editor.readFiles", { count: files.length });
        onAsk({
            text: draws
                ? t("editor.drawRequest", { text: asked, interpolation: { escapeValue: false } })
                : asked,
            quote: subject?.quote ?? null,
            section: subject?.section ?? null,
            files,
        });
        setText("");
        setFiles([]);
        onClearSubject();
    }
    return (
        <form
            ref={form}
            onSubmit={(event) => {
                event.preventDefault();
                send();
            }}
            className={className}
        >
            <FileInput
                multiple
                aria-label={t("editor.files")}
                accept={READABLE_FILES}
                maxFiles={ASK_FILES_MAX}
                minSize={1}
                maxSize={SOURCE_BYTES_MAX}
                value={files}
                onValueChange={setFiles}
                disabled={!attachable}
                onReject={() =>
                    toast.error(
                        t("editor.filesRejected", {
                            count: ASK_FILES_MAX,
                            types: fileTypes(READABLE_FILES, t),
                            size: fileSize(SOURCE_BYTES_MAX, i18n.resolvedLanguage),
                        }),
                    )
                }
            >
                <FileInputDropzone className="relative flex flex-col rounded-card data-dragging:bg-link/14">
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
                    {files.length > 0 && <FileChips label={t("editor.files")} className="mx-2 mt-2" />}
                    <div className="flex items-end">
                        {attachable && (
                            <FileInputTrigger
                                variant="ghost"
                                aria-label={t("editor.attach")}
                                title={t("editor.attach")}
                                className="my-1.5 ms-1.5 size-8 shrink-0 px-0 text-ink-soft hover:text-ink"
                            >
                                <Icon name="paperclip" className="size-4.5" />
                            </FileInputTrigger>
                        )}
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
                            className="max-h-40 min-h-11 min-w-0 flex-1 px-2 py-3 font-display text-sm leading-5 font-medium"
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
                                disabled={empty}
                                focusableWhenDisabled
                                className="m-1.5 size-8 bg-ink text-surface hover:bg-ink/85 hover:text-surface data-disabled:bg-hover data-disabled:text-muted data-disabled:opacity-100"
                            />
                        )}
                    </div>
                </FileInputDropzone>
            </FileInput>
        </form>
    );
}
