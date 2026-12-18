import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { DOCUMENT_STATUSES, type DocumentStatus, type RecentDocument } from "@ouvrage/shared";
import { FilterTab, FilterTabs } from "@ouvrage/ui/filter-tabs";
import { Icon } from "@ouvrage/ui/icon";
import { Avatar } from "@ouvrage/ui/table";
import { KIND_ICONS } from "@/components/projects/kind-icons";
import { DocumentBadge } from "@/components/projects/project-status";
import { timeAgo } from "@/libs/time-ago";
import { useTRPC } from "@/trpc";
import { CardEmpty, CardList, CardListSkeleton, filterTabClass } from "@/components/common/card";

/** Nobody has edited the ones not started. */
const STATUSES = DOCUMENT_STATUSES.filter((status) => status !== "planned");

/** The documents edited last, newest first; each one leads to its project. */
export function RecentDocuments({
    status,
    onStatusChange,
}: {
    status: DocumentStatus | undefined;
    onStatusChange: (status: DocumentStatus | undefined) => void;
}) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const { data: documents, isError } = useQuery(trpc.documents.recent.queryOptions());
    if (isError) return <CardEmpty>{t("overview.documentsFailed")}</CardEmpty>;
    if (documents?.length === 0) return <CardEmpty>{t("overview.noDocuments")}</CardEmpty>;
    const found = status ? documents?.filter((document) => document.status === status) : documents;
    return (
        <>
            <FilterTabs
                aria-label={t("overview.filterDocuments")}
                className="gap-2 px-5.5 py-4"
                value={status ?? "all"}
                onValueChange={(value) =>
                    value && onStatusChange(value === "all" ? undefined : (value as DocumentStatus))
                }
            >
                <FilterTab value="all" count={documents ? documents.length : null} className={filterTabClass}>
                    {t("projects.all")}
                </FilterTab>
                {STATUSES.map((item) => (
                    <FilterTab
                        key={item}
                        value={item}
                        count={
                            documents ? documents.filter((document) => document.status === item).length : null
                        }
                        className={filterTabClass}
                    >
                        {t(`documentStatuses.${item}`)}
                    </FilterTab>
                ))}
            </FilterTabs>
            {!found ? (
                <CardListSkeleton />
            ) : found.length ? (
                <CardList>
                    {found.map((document) => (
                        <li key={document.id} className="border-b border-table-line last:border-b-0">
                            <DocumentRow document={document} />
                        </li>
                    ))}
                </CardList>
            ) : (
                <CardEmpty>{t("overview.noDocumentMatch")}</CardEmpty>
            )}
        </>
    );
}

function DocumentRow({ document }: { document: RecentDocument }) {
    const { t, i18n } = useTranslation();
    const { kind, status, project, editor, updatedAt } = document;
    const title = document.title ?? t(`documentKinds.${kind}`);
    return (
        <Link
            to="/projects/$id"
            params={{ id: project.id }}
            className="flex items-center gap-3.5 px-5.5 py-3.5 transition-colors outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
            <Icon name={KIND_ICONS[kind]} className="text-muted" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[15px] leading-5 font-semibold text-ink" title={title}>
                    {title}
                </span>
                <span className="truncate text-sm font-medium text-muted">
                    {t(`documentKinds.${kind}`)} · {project.name}
                </span>
            </span>
            <time
                dateTime={updatedAt.toISOString()}
                className="shrink-0 text-[13px] font-medium text-muted max-sm:hidden"
            >
                {timeAgo(updatedAt, i18n.resolvedLanguage)}
            </time>
            <DocumentBadge status={status} />
            <span title={editor.name}>
                <span className="sr-only">{editor.name}</span>
                <Avatar {...editor} className="size-8 text-[11px]" />
            </span>
            <Icon name="chevron-down" className="-rotate-90 text-muted rtl:rotate-90" />
        </Link>
    );
}
