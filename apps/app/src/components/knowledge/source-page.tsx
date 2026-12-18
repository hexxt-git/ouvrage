import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@ouvrage/ui/button";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Avatar } from "@ouvrage/ui/table";
import { toast } from "@ouvrage/ui/toast";
import { Musing } from "@/components/common/musing";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { useTRPC } from "@/trpc";
import { ProjectTags, TagDialog } from "./project-tags";
import { KnowledgeCrumbs } from "./knowledge-crumbs";
import { NotePage } from "./note-page";
import { Fact, Lede, Notice, Reading, ReadingSkeleton } from "./reading";
import { SourceMenu, useReadAgain } from "./source-menu";
import { SourceBadge, SourceKind, type OpenSource } from "./source-parts";

/** One file or note of the company: exactly what the agent has of it. */
export function SourcePage({
    id,
    edit,
    onEditChange,
}: {
    id: string;
    /** A note is open to be changed. */
    edit: boolean;
    onEditChange: (edit: boolean) => void;
}) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const navigate = useNavigate();
    const [tagging, setTagging] = useState(false);
    const { data: source, isError } = useQuery(trpc.knowledge.source.queryOptions({ id }));
    if (!source)
        return (
            <>
                <KnowledgeCrumbs>
                    {isError ? (
                        <h1 className="truncate">{t("knowledge.notFound")}</h1>
                    ) : (
                        <Skeleton className="w-56" />
                    )}
                </KnowledgeCrumbs>
                {!isError && <ReadingSkeleton />}
            </>
        );
    const { title, file, projects, canTag, status, canChange, createdAt, addedBy } = source;
    if (edit && !file && canChange) return <NotePage note={source} onDone={() => onEditChange(false)} />;
    const leave = () => void navigate({ to: "/knowledge" });
    const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "long" });
    return (
        <>
            <KnowledgeCrumbs
                actions={
                    <span className="flex shrink-0 items-center gap-2">
                        {source.stored && <OriginalButton id={id} />}
                        {!file && canChange && (
                            <Button variant="outline" onClick={() => onEditChange(true)}>
                                {t("knowledge.edit")}
                            </Button>
                        )}
                        <SourceMenu source={source} onRemoved={leave} />
                    </span>
                }
            >
                <h1 className="truncate">{title}</h1>
            </KnowledgeCrumbs>
            <Reading
                aside={
                    <>
                        <Fact name={t("knowledge.columns.status")}>
                            <span className="flex pt-0.5">
                                <SourceBadge status={status} />
                            </span>
                        </Fact>
                        <Fact name={t("knowledge.columns.kind")}>
                            {file && <span className="block">{file.name}</span>}
                            <SourceKind file={file} />
                        </Fact>
                        <Fact name={t("knowledge.columns.added")}>
                            <span className="flex items-center gap-2.5 pt-0.5">
                                {addedBy && <Avatar {...addedBy} className="size-8 text-[11px]" />}
                                <span className="flex flex-col leading-5">
                                    {addedBy?.name}
                                    <time dateTime={createdAt.toISOString()} className="text-sm text-muted">
                                        {date.format(createdAt)}
                                    </time>
                                </span>
                            </span>
                        </Fact>
                        <Fact name={t("projects.title")}>
                            <span className="flex flex-col items-start gap-2.5 pt-0.5">
                                <ProjectTags
                                    projects={projects}
                                    onPick={({ id }) =>
                                        void navigate({ to: "/knowledge", search: { project: id } })
                                    }
                                />
                                {canTag && (
                                    <Button variant="outline" onClick={() => setTagging(true)}>
                                        {t("knowledge.tag")}
                                    </Button>
                                )}
                            </span>
                            {tagging && <TagDialog source={source} open onOpenChange={setTagging} />}
                        </Fact>
                    </>
                }
            >
                <SourceText source={source} />
            </Reading>
        </>
    );
}

function SourceText({ source }: { source: OpenSource }) {
    const { t } = useTranslation();
    const { readAgain, pending } = useReadAgain();
    const { id, file, status, summary, markdown, canRead } = source;
    if (status === "reading")
        return (
            <>
                <Notice>{t("knowledge.reading")}</Notice>
                <Musing about="look" className="text-base" />
            </>
        );
    if (status !== "ready")
        return (
            <Notice
                action={
                    canRead && (
                        <Button
                            variant="outline"
                            className="bg-surface"
                            disabled={pending}
                            onClick={() => readAgain(id)}
                        >
                            {t("knowledge.readAgain")}
                        </Button>
                    )
                }
            >
                {t(
                    status === "failed"
                        ? "knowledge.unreadable"
                        : canRead
                          ? "knowledge.unread"
                          : "knowledge.unreadDemo",
                )}
            </Notice>
        );
    return (
        <>
            {summary && <Lede>{summary}</Lede>}
            {file && (
                <p className="border-b border-table-line pb-2.5 font-display text-help font-semibold text-muted">
                    {t("knowledge.whatWasRead")}
                </p>
            )}
            {markdown ? <RichTextView page markdown={markdown} /> : <p>{t("knowledge.nothingRead")}</p>}
        </>
    );
}

/** Opens the file itself. Its link is made on the press, as it only lasts a few minutes. */
function OriginalButton({ id }: { id: string }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const open = useMutation({
        // The tab has to open within the press, or the browser blocks it.
        mutationFn: async (tab: Window | null) => {
            const { url } = await queryClient.fetchQuery(
                trpc.knowledge.file.queryOptions({ id }, { staleTime: 0 }),
            );
            if (tab) tab.location.href = url;
            else location.assign(url);
        },
        onError: (_, tab) => {
            tab?.close();
            toast.error(t("common.tryAgain"));
        },
    });
    return (
        <Button
            variant="outline"
            disabled={open.isPending}
            onClick={() => open.mutate(window.open("", "_blank"))}
        >
            {t("knowledge.openOriginal")}
        </Button>
    );
}
