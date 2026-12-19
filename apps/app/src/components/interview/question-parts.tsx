import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { READABLE_FILES, type InterviewStep, type OpenOffer, type Person } from "@ouvrage/shared";
import {
    AlertDialog,
    AlertDialogBackdrop,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@ouvrage/ui/alert-dialog";
import { Button, buttonClass } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { FileInput, FileInputDropzone } from "@ouvrage/ui/file-input";
import { Icon } from "@ouvrage/ui/icon";
import {
    Menu,
    MenuCheckboxItem,
    MenuContent,
    MenuGroup,
    MenuGroupLabel,
    MenuItem,
    MenuSeparator,
    MenuTrigger,
} from "@ouvrage/ui/menu";
import { Avatar } from "@ouvrage/ui/table";
import { toast } from "@ouvrage/ui/toast";
import { LookUps } from "@/components/common/look-ups";
import { Musing } from "@/components/common/musing";
import { OpenDocumentOffer } from "@/components/common/offer-row";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { namesOf } from "@/libs/names";
import { timeAgo } from "@/libs/time-ago";
import { AnswerSource } from "./answer-source";
import { fileTypes } from "./inputs/files-input";
import { QuestionInput } from "./inputs/question-input";
import type { Answering } from "./use-answering";

export const inkButton = "border-ink bg-ink text-surface shadow-none hover:bg-ink/85";
export const quietButton = "h-9.5 px-3 text-sm tracking-normal";
export const headingClass = "text-2xl leading-8 font-bold tracking-[-0.015em] text-balance text-ink";
export const riseClass = "animate-rise motion-reduce:animate-none";

/** The form around the interview. A file dropped anywhere on it is read. */
export function AnswerForm({
    answering: { submit, read, open, opening, close },
    className,
    after,
    children,
}: {
    answering: Answering;
    className?: string;
    /** Under the form, and not a part of it. */
    after?: ReactNode;
    children: ReactNode;
}) {
    const { t } = useTranslation();
    return (
        <FileInput
            multiple
            aria-label={t("interview.files.choose")}
            accept={READABLE_FILES}
            value={[]}
            onValueChange={(files) => void read(files)}
            onReject={() =>
                toast.error(t("interview.files.rejected", { types: fileTypes(READABLE_FILES, t) }))
            }
            announcement={() => null}
            className={cn("flex min-h-0 min-w-0 flex-1", className)}
        >
            <FileInputDropzone className="group/drop relative flex min-h-0 min-w-0 flex-1 flex-col">
                <form
                    onSubmit={submit}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                            event.preventDefault();
                            event.currentTarget.requestSubmit();
                        } else if (event.key === "Escape" && open && !event.defaultPrevented) close();
                    }}
                    className="flex min-h-0 min-w-0 flex-1 flex-col"
                >
                    {children}
                </form>
                {after}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-3 z-10 hidden flex-col items-center justify-center gap-2 rounded-card border border-dashed border-link bg-surface/95 font-display group-data-dragging/drop:flex"
                >
                    <Icon name="upload" className="size-7 text-ink" />
                    <p className="text-xl font-bold text-ink">{t("interview.files.release")}</p>
                    <p className="text-[15px] font-medium text-muted">
                        {t(opening ? "interview.files.releaseHint" : "interview.files.releaseOne")}
                    </p>
                </div>
            </FileInputDropzone>
        </FileInput>
    );
}

/** A document that exists and may be the one to change. One can also go on here. */
export function ChangeInstead({ offer, className }: { offer: OpenOffer; className?: string }) {
    const { t } = useTranslation();
    return (
        <section
            aria-label={t("offers.existing")}
            className={cn("flex flex-col gap-2 font-display", className)}
        >
            {offer.reason && (
                <RichTextView
                    markdown={offer.reason}
                    className="font-sans text-[15px] leading-5.5 text-pretty text-ink"
                />
            )}
            <ul className="overflow-hidden rounded-card border border-edge bg-surface">
                <OpenDocumentOffer offer={offer} />
            </ul>
        </section>
    );
}

/** The question on screen with its input. */
export function QuestionBlock({ answering, className }: { answering: Answering; className?: string }) {
    const { t } = useTranslation();
    const { asked, open, value, change, incomplete, headingId, interview } = answering;
    if (!asked) return null;
    const { prompt, help, suggestion } = asked;
    return (
        <section aria-labelledby={headingId} className={cn("@container flex flex-col gap-5", className)}>
            <div className="flex flex-col gap-1.5 font-display">
                <h2 id={headingId} className={headingClass}>
                    {prompt}
                </h2>
                {interview.note && !open ? (
                    <p role="status" className="text-[15px] leading-5.5 font-medium text-pretty text-ink">
                        {interview.note}
                    </p>
                ) : (
                    help && (
                        <p className="text-[15px] leading-5.5 font-medium text-pretty text-muted">{help}</p>
                    )
                )}
                {open && <StepNote step={open} />}
            </div>
            <div data-answer="" className="flex max-w-160 flex-col gap-3">
                <UsedFile answering={answering} />
                <QuestionInput
                    key={asked.id}
                    question={asked}
                    value={value}
                    onChange={change}
                    labelledBy={headingId}
                />
                {suggestion && !open?.answer && !answering.file && (
                    <p className="font-display text-sm font-medium text-muted">{suggestion.reason}</p>
                )}
                {incomplete && (
                    <p role="alert" className="font-display text-sm font-medium text-danger">
                        {t("interview.incomplete")}
                    </p>
                )}
            </div>
        </section>
    );
}

/** The file being read for this question, then what it gave. Taking it off puts back what was there. */
export function UsedFile({
    answering: { moves, file, uploading, dropFile, retryFile },
}: {
    answering: Pick<Answering, "file" | "uploading" | "dropFile" | "retryFile"> & {
        moves: Pick<Answering["moves"], "looking">;
    };
}) {
    const { t, i18n } = useTranslation();
    const name = uploading?.name ?? moves.looking ?? file?.name;
    if (!name) return null;
    const state = uploading ? "uploading" : moves.looking ? "looking" : file!.state;
    const busy = state === "uploading" || state === "looking";
    const part = new Intl.NumberFormat(i18n.resolvedLanguage, {
        style: "percent",
        maximumFractionDigits: 0,
    }).format(uploading?.part ?? 0);
    return (
        <div
            data-file=""
            className="flex min-h-14 items-center gap-3 rounded-button bg-band py-2 ps-4 pe-2 font-display"
        >
            <Icon name="document-text" className="text-ink-soft" />
            <span role={state === "looking" ? undefined : "status"} className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm leading-5 font-semibold text-ink">{name}</span>
                {state === "looking" ? (
                    <Musing about="look" label={t("interview.files.one.looking")} />
                ) : (
                    <span className="text-sm leading-5 font-medium text-muted tabular-nums">
                        {t(`interview.files.one.${state}`, { part })}
                    </span>
                )}
            </span>
            {state === "failed" && (
                <Button variant="ghost" className="h-9 shrink-0 px-3 text-sm" onClick={retryFile}>
                    {t("interview.files.again")}
                </Button>
            )}
            {!busy && (
                <Button
                    variant="ghost"
                    aria-label={t("interview.remove", { name })}
                    className="size-9 shrink-0 px-0"
                    onClick={dropFile}
                >
                    <Icon name="add" className="rotate-45" />
                </Button>
            )}
        </div>
    );
}

/** A step that isn't a plain answer says so when it is opened. */
function StepNote({ step: { status, assignees, source, declined } }: { step: InterviewStep }) {
    const { t, i18n } = useTranslation();
    const text =
        status === "assigned"
            ? t("interview.note.assigned", { name: namesOf(assignees, i18n.resolvedLanguage) })
            : source
              ? t("interview.note.source", { name: source })
              : assignees.length
                ? t("interview.note.answeredBy", { name: assignees[0]!.name })
                : status === "skipped" && declined?.length
                  ? t("interview.note.declined", { name: namesOf(declined, i18n.resolvedLanguage) })
                  : "";
    return text ? <p className="text-[15px] leading-5.5 font-medium text-ink-soft">{text}</p> : null;
}

/** The way on, always in the same place, and what to do with a question one can't answer. */
export function AnswerBar({ answering, className }: { answering: Answering; className?: string }) {
    const { t } = useTranslation();
    const { interview, moves, open, opening, thinking, waiting, unreached, close, skip, assign, readEntry } =
        answering;
    const { question, stalled, project } = interview;
    const next = !open && !thinking ? question : null;
    return (
        <div className={cn("flex flex-col gap-3", className)}>
            {unreached && (
                <p role="status" className="font-display text-sm font-medium text-ink-soft">
                    {t("interview.unreached")}
                </p>
            )}
            {moves.error && (
                <p role="alert" className="font-display text-sm font-medium text-danger">
                    {t(
                        moves.error.data?.code === "PRECONDITION_FAILED"
                            ? "interview.off"
                            : moves.finishFailed
                              ? "interview.end.failed"
                              : "interview.failed",
                    )}
                </p>
            )}
            <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
                {next && !opening && (
                    <>
                        <Button
                            variant="ghost"
                            className={cn(quietButton, "-ms-3")}
                            onClick={() => skip(next)}
                        >
                            {t("interview.skip")}
                        </Button>
                        <SendTo people={project.people} onSend={(emails) => assign(next, emails)} />
                    </>
                )}
                {next && !opening && next.input.type !== "files" && (
                    <AnswerSource
                        projectId={project.id}
                        disabled={waiting}
                        onPick={(entry) => void readEntry(entry)}
                        className={quietButton}
                    />
                )}
                <div className="ms-auto flex gap-3">
                    {open && !open.answer && (
                        <Button variant="outline" onClick={close}>
                            {t("common.close")}
                        </Button>
                    )}
                    <Button type="submit" className={cn("min-w-32", inkButton)} disabled={waiting}>
                        {open
                            ? t(open.answer ? "interview.done" : "interview.end.answer")
                            : question || thinking
                              ? t("interview.next")
                              : stalled
                                ? t("interview.stalled.retry")
                                : t("interview.end.write")}
                    </Button>
                </div>
            </div>
        </div>
    );
}

/** Picks who gets the question; the first of them to answer settles it. */
export function SendTo({
    people,
    onSend,
    className = quietButton,
}: {
    people: Person[];
    onSend: (emails: string[]) => void;
    className?: string;
}) {
    const { t } = useTranslation();
    const [picked, setPicked] = useState<string[]>([]);
    if (!people.length) return null;
    return (
        <Menu onOpenChange={(open) => open && setPicked([])}>
            <MenuTrigger className={buttonClass("ghost", "md", cn(className, "data-open:bg-hover"))}>
                {t("interview.send.open")}
            </MenuTrigger>
            <MenuContent side="top" align="start" className="w-72">
                <MenuGroup className="relative max-h-72 overflow-y-auto">
                    <MenuGroupLabel>{t("interview.send.who")}</MenuGroupLabel>
                    {people.map(({ name, email }) => (
                        <MenuCheckboxItem
                            key={email}
                            value={email}
                            checked={picked.includes(email)}
                            onCheckedChange={(checked) =>
                                setPicked((all) =>
                                    checked ? [...all, email] : all.filter((other) => other !== email),
                                )
                            }
                        >
                            <Avatar name={name} email={email} className="size-8 text-[11px]" />
                            <span className="truncate">{name}</span>
                        </MenuCheckboxItem>
                    ))}
                </MenuGroup>
                <MenuSeparator />
                <MenuItem
                    value="send"
                    disabled={!picked.length}
                    onSelect={() => onSend(picked)}
                    className="justify-center font-semibold text-ink"
                >
                    {picked.length
                        ? t("interview.send.to", { count: picked.length })
                        : t("interview.send.pick")}
                </MenuItem>
            </MenuContent>
        </Menu>
    );
}

/** Holds the place of the next question while the agent picks it. */
export function Thinking({ answering, className }: { answering: Answering; className?: string }) {
    const { t } = useTranslation();
    const { reading, interview } = answering;
    return (
        <div aria-busy="true" className={cn("flex min-h-48 flex-col gap-2", className)}>
            <Musing
                about={reading ? "look" : "think"}
                label={reading ? t("interview.reading", { name: reading }) : t("interview.thinking")}
                className="gap-3 text-lg leading-7 font-semibold text-ink"
            />
            {reading && (
                <p aria-hidden="true" className="truncate ps-6.5 font-display text-sm font-medium text-muted">
                    {reading}
                </p>
            )}
            <LookUps steps={interview.lookUps} className="pt-1" />
        </div>
    );
}

/** Says where a person who comes back had stopped, and lets them start again. */
export function Returned({
    answering: { returnedAt, moves, restart },
    className,
}: {
    answering: Answering;
    className?: string;
}) {
    const { t, i18n } = useTranslation();
    const [now] = useState(Date.now);
    if (!returnedAt) return null;
    const recent = now - returnedAt.getTime() < 120_000;
    return (
        <div
            className={cn(
                "flex items-center justify-between gap-4 rounded-button bg-band py-1 ps-4 pe-1 font-display",
                className,
            )}
        >
            <p className="text-sm font-medium text-ink-soft">
                {recent
                    ? t("interview.returnedNow")
                    : t("interview.returned", { time: timeAgo(returnedAt, i18n.resolvedLanguage) })}
            </p>
            <AlertDialog
                onOpenChange={(next, details) => {
                    if (!next && details.returnValue === "confirm") void restart();
                }}
            >
                <AlertDialogTrigger
                    disabled={moves.busy}
                    className={buttonClass("ghost", "md", "h-9 shrink-0 px-3 text-sm tracking-normal")}
                >
                    {t("interview.restart.open")}
                </AlertDialogTrigger>
                <AlertDialogBackdrop />
                <AlertDialogContent>
                    <AlertDialogTitle>{t("interview.restart.title")}</AlertDialogTitle>
                    <AlertDialogDescription>{t("interview.restart.body")}</AlertDialogDescription>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                        <AlertDialogClose value="cancel">{t("common.cancel")}</AlertDialogClose>
                        <AlertDialogClose
                            value="confirm"
                            variant="danger"
                            data-agent-confirm={t("interview.restart.body")}
                        >
                            {t("interview.restart.confirm")}
                        </AlertDialogClose>
                    </div>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

/** In the question's place when there is none: the agent failed, or has all it needs. */
export function NoQuestion({
    answering: { interview, moves, ended, reopen },
    className,
}: {
    answering: Answering;
    className?: string;
}) {
    const { t, i18n } = useTranslation();
    if (moves.finishing)
        return (
            <section aria-busy="true" className={cn("flex flex-col gap-1.5 font-display", className)}>
                <h2 className={headingClass}>{t("interview.end.writing")}</h2>
                <p
                    role="status"
                    className="max-w-140 text-[15px] leading-5.5 font-medium text-pretty text-muted"
                >
                    {t("interview.end.writingBody")}
                </p>
                <Musing className="pt-3" />
            </section>
        );
    const missing = ended ? interview.steps.filter(({ status }) => status !== "answered") : [];
    return (
        <section className={cn("flex flex-col gap-5 font-display", className)}>
            <div className="flex flex-col gap-1.5">
                <h2 className={headingClass}>
                    {t(ended ? "interview.end.title" : "interview.stalled.title")}
                </h2>
                <p className="max-w-140 text-[15px] leading-5.5 font-medium text-pretty text-muted">
                    {!ended
                        ? t("interview.stalled.body")
                        : missing.length
                          ? t("interview.end.bodyMissing", { count: missing.length })
                          : t("interview.end.body")}
                </p>
            </div>
            {missing.length > 0 && (
                <ul className="max-w-160">
                    {missing.map(({ question, status, assignees, declined }) => (
                        <li
                            key={question.id}
                            className="flex min-h-15 items-center gap-4 border-t border-table-line py-2 last:border-b"
                        >
                            <span className="flex min-w-0 flex-1 flex-col">
                                <span className="text-[15px] leading-5.5 font-semibold text-ink">
                                    {question.prompt}
                                </span>
                                <span className="text-sm font-medium text-muted">
                                    {status === "assigned"
                                        ? t("interview.waitingFor", {
                                              name: namesOf(assignees, i18n.resolvedLanguage),
                                          })
                                        : declined?.length
                                          ? t("interview.declined", {
                                                name: namesOf(declined, i18n.resolvedLanguage),
                                            })
                                          : t("interview.skipped")}
                                </span>
                            </span>
                            <Button
                                variant="outline"
                                className="shrink-0 bg-surface"
                                aria-label={t("interview.end.answerNamed", { prompt: question.prompt })}
                                onClick={() => reopen(question.id)}
                            >
                                {t("interview.end.answer")}
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
