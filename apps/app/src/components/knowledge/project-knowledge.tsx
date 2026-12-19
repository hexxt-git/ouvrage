import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Badge } from "@ouvrage/ui/table";
import { Loading } from "@/components/common/loading";
import { timeAgo } from "@/libs/time-ago";
import { useTRPC } from "@/trpc";
import { SourceBadge, SourceIcon, SourceKind, type ListedSource } from "./source-parts";
import { useAdding } from "./use-adding";

const rowClass = "flex min-h-15 items-center gap-3.5 px-5.5 py-2.5";
const itemClass = "border-b border-table-line last:border-b-0";
const linkClass =
    "transition-colors outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

/** The files and notes tagged with a project, and the way to the rest of the knowledge base. Fills a card's tab. */
export function ProjectKnowledge({ projectId }: { projectId: string }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const { uploading } = useAdding(projectId);
    const { data, isError } = useQuery(trpc.knowledge.ofProject.queryOptions({ projectId }));
    const empty = data?.sources.length === 0 && !uploading.length;
    return (
        <>
            <div className="relative min-h-0 flex-1 overflow-y-auto border-t border-table-line">
                {isError && <Message>{t("knowledge.failed")}</Message>}
                {!data && !isError && (
                    <Loading>
                        <Rows />
                    </Loading>
                )}
                {empty && <Message>{t("knowledge.emptyProject")}</Message>}
                <ul>
                    {uploading.map(({ id, name }) => (
                        <li key={`uploading-${id}`} className={cn(itemClass, rowClass)}>
                            <span className="min-w-0 flex-1 truncate font-display text-[15px] font-semibold text-ink">
                                {name}
                            </span>
                            <Badge tone="waiting" dot>
                                {t("knowledge.uploading")}
                            </Badge>
                        </li>
                    ))}
                    {data?.sources.map((source) => (
                        <li key={source.id} className={itemClass}>
                            <SourceRow source={source} />
                        </li>
                    ))}
                </ul>
            </div>
            {data && (
                <Link
                    to="/knowledge"
                    className={cn(
                        "flex h-12 shrink-0 items-center justify-between border-t border-table-line px-5.5 font-display text-sm font-semibold text-ink-soft tabular-nums",
                        linkClass,
                    )}
                >
                    {t("knowledge.andLibrary", { count: data.others })}
                    <Icon name="chevron-down" className="-rotate-90 text-muted rtl:rotate-90" />
                </Link>
            )}
        </>
    );
}

function SourceRow({ source: { id, title, file, status, addedBy, createdAt } }: { source: ListedSource }) {
    const { i18n } = useTranslation();
    return (
        <Link to="/knowledge/company/$id" params={{ id }} className={cn(rowClass, linkClass)}>
            <SourceIcon file={file} />
            <span className="flex min-w-0 flex-1 flex-col font-display">
                <span className="truncate text-[15px] leading-5 font-semibold text-ink">{title}</span>
                <span className="truncate text-sm leading-5 font-medium text-muted">
                    <SourceKind file={file} />
                    {" · "}
                    {addedBy && `${addedBy.name}, `}
                    {timeAgo(createdAt, i18n.resolvedLanguage)}
                </span>
            </span>
            {status !== "ready" && <SourceBadge status={status} />}
        </Link>
    );
}

const Message = ({ children }: { children: ReactNode }) => (
    <p className="px-5.5 py-5 font-display text-subtitle font-medium text-muted">{children}</p>
);

const Rows = () => (
    <div aria-hidden="true">
        {["w-40", "w-52"].map((width) => (
            <div key={width} className={rowClass}>
                <Skeleton className="h-10 w-8" />
                <span className="flex flex-col gap-2">
                    <Skeleton className={width} />
                    <Skeleton className="h-3.5 w-32" />
                </span>
            </div>
        ))}
    </div>
);
