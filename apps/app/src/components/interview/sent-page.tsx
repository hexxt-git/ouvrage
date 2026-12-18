import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { SOURCE_BYTES_MAX, type Attachment, type SentQuestion } from "@ouvrage/shared";
import { Button, buttonClass } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Avatar } from "@ouvrage/ui/table";
import { toast } from "@ouvrage/ui/toast";
import { Loading } from "@/components/common/loading";
import { BreadcrumbBar } from "@/components/shell/breadcrumb-bar";
import { timeAgo } from "@/libs/time-ago";
import { isUnreached, untilReached } from "@/libs/unsent";
import { useTRPC } from "@/trpc";
import { isReady, startingValue, toAnswer } from "./answers";
import { QuestionInput } from "./inputs/question-input";
import { headingClass, inkButton, quietButton, UsedFile } from "./question-parts";
import { useKeeping } from "./use-keeping";
import { useUploads } from "./use-uploads";

const columnClass = "mx-auto w-full max-w-174";

/** A question of a colleague's interview, for one of those it was sent to. */
export function SentPage({ projectId, askId }: { projectId: string; askId: string }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const { data: sent, error } = useQuery(
        trpc.interviews.sent.queryOptions(
            { projectId, id: askId },
            {
                retry: (failures, error) =>
                    isUnreached(error) || (failures < 2 && error.data?.httpStatus === 500),
            },
        ),
    );
    const gone = error?.data?.code === "NOT_FOUND";
    const page = (name: ReactNode, body: ReactNode) => (
        <div className="flex min-h-0 flex-1 flex-col">
            <BreadcrumbBar
                to="/projects"
                parent={t("projects.title")}
                trail={name ? [{ to: "/projects/$id", params: { id: projectId }, name }] : []}
            >
                <h1 className="truncate">{t("interview.sent.title")}</h1>
            </BreadcrumbBar>
            {body}
        </div>
    );
    if (error)
        return page(
            null,
            <Settled
                projectId={projectId}
                title={t(gone ? "interview.sent.gone" : "interview.sent.failed")}
                body={t(gone ? "interview.sent.goneBody" : "interview.sent.failedBody")}
            />,
        );
    if (!sent) return page(<Skeleton className="w-36" />, <SentSkeleton />);
    const { status, by, from, project } = sent;
    return page(
        project.name,
        status === "open" ? (
            <Reply key={sent.id} projectId={projectId} sent={sent} />
        ) : (
            <Settled
                projectId={projectId}
                title={t(`interview.sent.${status}`, { name: by?.name })}
                body={t(`interview.sent.${status}Body`, { name: from.name })}
            />
        ),
    );
}

function Reply({ projectId, sent }: { projectId: string; sent: SentQuestion }) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const { id, question, from, title, at } = sent;
    const key = trpc.interviews.sent.queryKey({ projectId, id });
    const options = {
        onMutate: () => queryClient.cancelQueries({ queryKey: key }),
        onSuccess(after: SentQuestion) {
            queryClient.setQueryData(key, after);
            void queryClient.invalidateQueries({ queryKey: trpc.projects.get.queryKey({ id: projectId }) });
        },
    };
    const keep = useMutation(trpc.interviews.keepReply.mutationOptions({ networkMode: "always" }));
    const reply = useMutation(trpc.interviews.reply.mutationOptions({ ...options, ...untilReached }));
    const decline = useMutation(trpc.interviews.decline.mutationOptions({ ...options, ...untilReached }));
    const keeping = useKeeping(`sent/${id}`, (_, { value }) =>
        keep.mutateAsync({ projectId, id, value: value as never }),
    );
    const uploads = useUploads();
    const [failed, setFailed] = useState<File[] | null>(null);
    const [tried, setTried] = useState(false);
    const headingId = useId();
    const typed = keeping.typed[question.id] ?? sent.typed;
    const value = typed ? typed.value : startingValue(question, null);
    const busy = reply.isPending || decline.isPending || uploads.sending !== null;
    const ready = isReady(question.input, value);

    const put = (next: unknown) => keeping.put(question.id, { value: next, source: null, answer: null });

    async function give(files: File[], kept: Attachment[]) {
        const wrong = files.find(({ size }) => size > SOURCE_BYTES_MAX || size === 0);
        if (wrong)
            return void toast.error(
                t(wrong.size ? "interview.files.tooBig" : "interview.files.empty", { name: wrong.name }),
            );
        setFailed(null);
        try {
            put([...kept, ...(await uploads.send(files))]);
        } catch {
            setFailed(files);
        }
    }

    function change(next: unknown) {
        reply.reset();
        if (question.input.type !== "files") return put(next);
        const files = next as (File | Attachment)[];
        const fresh = files.filter((file) => file instanceof File);
        const kept = files.filter((file) => !(file instanceof File));
        if (kept.length !== (value as Attachment[]).length) put(kept);
        if (fresh.length) void give(fresh, kept);
    }

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (busy) return;
        if (!ready) return setTried(true);
        const answer = toAnswer(question.input, value, { t, locale: i18n.resolvedLanguage ?? "en" });
        try {
            await keeping.during(async () => {
                await reply.mutateAsync({ projectId, id, answer });
                keeping.forgetAll();
            });
        } catch {
            return;
        }
    }

    const unreached = keeping.failing || (busy && (reply.failureCount > 0 || decline.failureCount > 0));
    const time = timeAgo(at, i18n.resolvedLanguage);
    return (
        <form
            onSubmit={(event) => void submit(event)}
            onKeyDown={(event) => {
                if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
                event.preventDefault();
                event.currentTarget.requestSubmit();
            }}
            className="-mx-7 -mb-7 flex min-h-0 flex-1 flex-col"
        >
            <div className="relative min-h-0 flex-1 overflow-y-auto">
                <section
                    aria-labelledby={headingId}
                    className={cn("@container flex flex-col gap-5 px-7 pt-7 pb-8", columnClass)}
                >
                    <div className="flex items-center gap-3 font-display">
                        <Avatar {...from} className="size-9" />
                        <p className="flex min-w-0 flex-col text-sm leading-5 font-medium text-muted">
                            <span className="truncate font-semibold text-ink">
                                {t("interview.sent.asks", { name: from.name })}
                            </span>
                            <span className="truncate">
                                {title
                                    ? t("interview.sent.for", { title, time })
                                    : t("interview.sent.forNew", { time })}
                            </span>
                        </p>
                    </div>
                    <div className="flex flex-col gap-1.5 font-display">
                        <h2 id={headingId} className={headingClass}>
                            {question.prompt}
                        </h2>
                        {question.help && (
                            <p className="text-[15px] leading-5.5 font-medium text-pretty text-muted">
                                {question.help}
                            </p>
                        )}
                    </div>
                    <div data-answer="" className="flex max-w-160 flex-col gap-3">
                        <UsedFile
                            answering={{
                                moves: { looking: null },
                                uploading: uploads.sending,
                                file: failed && { name: failed[0]!.name, state: "failed" },
                                dropFile: () => setFailed(null),
                                retryFile: () => failed && void give(failed, value as Attachment[]),
                            }}
                        />
                        <QuestionInput
                            question={question}
                            value={value}
                            onChange={change}
                            labelledBy={headingId}
                        />
                        {question.suggestion && (
                            <p className="font-display text-sm font-medium text-muted">
                                {question.suggestion.reason}
                            </p>
                        )}
                        {tried && !ready && (
                            <p role="alert" className="font-display text-sm font-medium text-danger">
                                {t("interview.sent.incomplete")}
                            </p>
                        )}
                    </div>
                </section>
            </div>
            <div className="shrink-0 border-t border-table-line">
                <div className={cn("flex flex-col gap-3 px-7 py-4", columnClass)}>
                    {unreached && (
                        <p role="status" className="font-display text-sm font-medium text-ink-soft">
                            {t("interview.unreached")}
                        </p>
                    )}
                    {(reply.isError || decline.isError) && (
                        <p role="alert" className="font-display text-sm font-medium text-danger">
                            {t("interview.failed")}
                        </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-2">
                        <Button
                            variant="ghost"
                            className={cn(quietButton, "-ms-3")}
                            disabled={busy}
                            onClick={() => decline.mutate({ projectId, id })}
                        >
                            {t("interview.sent.decline")}
                        </Button>
                        <Button type="submit" size="lg" className={cn("min-w-36", inkButton)} disabled={busy}>
                            {t("interview.sent.send")}
                        </Button>
                    </div>
                </div>
            </div>
        </form>
    );
}

/** The question needs nothing more from the reader. */
function Settled({ projectId, title, body }: { projectId: string; title: string; body: string }) {
    const { t } = useTranslation();
    return (
        <section className={cn("flex flex-col items-start gap-5 px-7 pt-7 font-display", columnClass)}>
            <div role="status" className="flex flex-col gap-1.5">
                <h2 className={headingClass}>{title}</h2>
                <p className="text-[15px] leading-5.5 font-medium text-pretty text-muted">{body}</p>
            </div>
            <Link to="/projects/$id" params={{ id: projectId }} className={buttonClass("outline", "md")}>
                {t("interview.sent.back")}
            </Link>
        </section>
    );
}

function SentSkeleton() {
    return (
        <Loading className={cn("flex min-h-0 flex-1 flex-col gap-5 px-7 pt-7", columnClass)}>
            <div className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex flex-col gap-2">
                    <Skeleton className="w-40" />
                    <Skeleton className="h-3.5 w-56" />
                </div>
            </div>
            <div className="flex flex-col gap-2.5">
                <Skeleton className="my-0.5 h-6 w-2/5" />
                <Skeleton className="my-0.5 w-3/5" />
            </div>
            <Skeleton className="h-40 max-w-160 rounded-control" />
        </Loading>
    );
}
