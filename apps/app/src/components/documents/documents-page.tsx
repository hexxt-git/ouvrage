import { useState } from "react";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { DOCUMENT_COLUMNS, DOCUMENT_KINDS, type DocumentKind, type ListedInterview } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ouvrage/ui/select";
import { Skeleton } from "@ouvrage/ui/skeleton";
import {
    Avatar,
    Badge,
    Table,
    TableCard,
    TableCell,
    TableEmpty,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
    TableSkeleton,
    TableSortHeader,
    TableToolbar,
} from "@ouvrage/ui/table";
import { LoadMore } from "@/components/common/load-more";
import { SearchInput } from "@/components/common/search-input";
import { DocumentIcon } from "@/components/projects/document-icon";
import { DocumentMenu } from "@/components/projects/document-menu";
import { PreparingMenu } from "@/components/projects/preparing-menu";
import { DocumentBadge } from "@/components/projects/project-status";
import { PageHeader } from "@/components/shell/page-header";
import { timeAgo } from "@/libs/time-ago";
import { useSettled } from "@/libs/use-settled";
import { useTRPC } from "@/trpc";
import { LISTED_STATUSES, sortOf, toggleSort, type DocumentsView, type ListedStatus } from "./documents-view";
import { NewDocumentMenu } from "./new-document-menu";

const COLUMN_COUNT = 6;
const WIDTHS = { title: undefined, project: "w-60", status: "w-36", issues: "w-36", edited: "w-56" };
const SKELETON_CELLS = [
    <div className="flex items-center gap-3.5">
        <Skeleton className="h-10 w-8" />
        <Skeleton className="h-6 w-48" />
    </div>,
    <Skeleton className="h-6 w-32" />,
    <Skeleton className="h-7 w-18 rounded-full" />,
    <Skeleton className="h-7 w-18 rounded-full" />,
    <div className="flex items-center gap-2.5">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-6 w-24" />
    </div>,
    null,
];
const filterClass = "h-11 w-auto min-w-40 border-table-line text-sm max-md:min-w-0 max-md:flex-1";
/** Over the link that covers the row. */
const overClass = "relative z-[1]";

/** Its link covers the row. */
const titleClass =
    "truncate text-[16px] font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset";
const projectClass = `${overClass} inline-block max-w-full truncate rounded-sm align-middle text-ink-soft outline-none hover:text-ink hover:underline focus-visible:ring-2 focus-visible:ring-ring`;

/** Every document of the workspace, whatever its project: search, filter, sort, and act on each row. */
export function DocumentsPage({
    view,
    onViewChange,
}: {
    view: DocumentsView;
    onViewChange: (view: DocumentsView) => void;
}) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const [typed, setTyped] = useState("");
    const search = useSettled(typed.trim(), 200);
    const { status, kind } = view;
    const { column: sort, direction } = sortOf(view);
    const written = status !== "preparing";
    const query = useInfiniteQuery(
        trpc.documents.list.infiniteQueryOptions(
            {
                status: written ? status : undefined,
                kind,
                sort,
                order: direction,
                search: search || undefined,
            },
            { getNextPageParam: (page) => page.next, placeholderData: keepPreviousData },
        ),
    );
    const open = useQuery(trpc.interviews.open.queryOptions());
    const needle = search.toLowerCase();
    const preparing = (open.data ?? []).filter(
        (interview) =>
            (!status || !written) &&
            (!kind || interview.kind === kind) &&
            `${interview.title ?? t("projects.newDocument")}\n${interview.project.name}`
                .toLowerCase()
                .includes(needle),
    );
    const pending = written ? query.isPending : open.isPending;
    const failed = written ? query.isError : open.isError;
    const total = preparing.length + (written ? (query.data?.pages[0]?.total ?? 0) : 0);
    // Something edited while the list is scrolled moves to its top, and would come twice.
    const documents = written &&
        query.data && [
            ...new Map(
                query.data.pages.flatMap(({ entries }) => entries.map((document) => [document.id, document])),
            ).values(),
        ];
    const change = (patch: DocumentsView) => onViewChange({ ...view, ...patch });
    const narrowed = Boolean(search || status || kind);

    return (
        <>
            <PageHeader
                title={t("documents.title")}
                subtitle={t("documents.subtitle")}
                actions={<NewDocumentMenu />}
            />
            <TableCard>
                <TableToolbar>
                    <SearchInput
                        label={t("documents.search")}
                        value={typed}
                        onValueChange={setTyped}
                        className="min-w-60 flex-1 max-md:basis-full"
                        inputClassName="h-11 border-table-line"
                    />
                    <Select
                        value={kind ?? "all"}
                        onValueChange={(value) =>
                            value && change({ kind: value === "all" ? undefined : (value as DocumentKind) })
                        }
                    >
                        <SelectTrigger aria-label={t("documents.filterKind")} className={filterClass}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">{t("documents.allKinds")}</SelectItem>
                            {DOCUMENT_KINDS.map((item) => (
                                <SelectItem key={item} value={item}>
                                    {t(`documentKinds.${item}`)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select
                        value={status ?? "all"}
                        onValueChange={(value) =>
                            value && change({ status: value === "all" ? undefined : (value as ListedStatus) })
                        }
                    >
                        <SelectTrigger aria-label={t("team.filterStatus")} className={filterClass}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">{t("team.allStatuses")}</SelectItem>
                            {LISTED_STATUSES.map((item) => (
                                <SelectItem key={item} value={item}>
                                    {t(`documentStatuses.${item}`)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </TableToolbar>
                <Table
                    aria-label={t("documents.title")}
                    aria-busy={pending}
                    stacked
                    className="table-fixed [--lead:2.875rem] md:min-w-250"
                >
                    <TableHead>
                        <tr>
                            {DOCUMENT_COLUMNS.map((column) => (
                                <TableSortHeader
                                    key={column}
                                    className={WIDTHS[column]}
                                    direction={sort === column ? direction : null}
                                    onSort={() => change(toggleSort(view, column))}
                                >
                                    {t(`documents.columns.${column}`)}
                                </TableSortHeader>
                            ))}
                            <TableHeader className="w-18">
                                <span className="sr-only">{t("team.columns.actions")}</span>
                            </TableHeader>
                        </tr>
                    </TableHead>
                    <tbody>
                        {preparing.map((interview) => (
                            <PreparingRow key={interview.id} interview={interview} />
                        ))}
                        {(documents || []).map((document) => {
                            const { id, title, project, editor, issues, updatedAt, canRemove } = document;
                            return (
                                <TableRow key={id} className="relative">
                                    <TableCell>
                                        <div className="flex items-center gap-3.5">
                                            <DocumentIcon kind={document.kind} />
                                            <div className="flex min-w-0 flex-col gap-0.5">
                                                <Link
                                                    to="/projects/$id/documents/$documentId"
                                                    params={{ id: project.id, documentId: id }}
                                                    title={title}
                                                    className={titleClass}
                                                >
                                                    {title}
                                                </Link>
                                                <span className="truncate text-sm font-medium text-muted max-md:sr-only">
                                                    {t(`documentKinds.${document.kind}`)}
                                                </span>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-sm font-medium max-md:basis-full">
                                        <Link
                                            to="/projects/$id"
                                            params={{ id: project.id }}
                                            title={project.name}
                                            className={projectClass}
                                        >
                                            {project.name}
                                        </Link>
                                    </TableCell>
                                    <TableCell>
                                        <DocumentBadge status={document.status} />
                                    </TableCell>
                                    <TableCell
                                        className={cn(
                                            "text-sm font-medium text-muted",
                                            !issues && "max-md:hidden",
                                        )}
                                    >
                                        {issues > 0 ? (
                                            <Badge tone="negative">
                                                {t("projects.issues", { count: issues })}
                                            </Badge>
                                        ) : (
                                            t("documents.noIssues")
                                        )}
                                    </TableCell>
                                    <TableCell className="text-sm font-medium text-ink-soft">
                                        <span className="flex items-center gap-2.5">
                                            {editor.email && (
                                                <Avatar
                                                    {...editor}
                                                    className={`${overClass} size-8 text-[11px] max-md:hidden`}
                                                />
                                            )}
                                            <span className="flex min-w-0 flex-col leading-4.5">
                                                <span className="truncate max-md:sr-only">{editor.name}</span>
                                                <time
                                                    dateTime={updatedAt.toISOString()}
                                                    className="text-muted"
                                                >
                                                    {timeAgo(updatedAt, i18n.resolvedLanguage)}
                                                </time>
                                            </span>
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        <div className={`${overClass} flex justify-end`}>
                                            <DocumentMenu
                                                document={document}
                                                canRemove={canRemove}
                                                className="hover:bg-ink/6"
                                            />
                                        </div>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                        {written && query.hasNextPage && (
                            <LoadMore
                                row
                                loaded={documents ? documents.length : 0}
                                onReach={() => {
                                    if (!query.isFetching) void query.fetchNextPage();
                                }}
                            />
                        )}
                        {written && query.isFetchingNextPage && (
                            <TableSkeleton rows={2} cells={SKELETON_CELLS} />
                        )}
                        {pending && <TableSkeleton rows={7} cells={SKELETON_CELLS} />}
                        {(failed || (!pending && !total)) && (
                            <TableEmpty colSpan={COLUMN_COUNT}>
                                {t(
                                    failed
                                        ? "documents.failed"
                                        : narrowed
                                          ? "documents.noMatch"
                                          : "documents.empty",
                                )}
                            </TableEmpty>
                        )}
                    </tbody>
                </Table>
                <TableFooter className="font-display text-sm font-medium text-muted">
                    {pending ? (
                        <Skeleton className="my-0.5 w-28" />
                    ) : (
                        <p>{total ? t("documents.total", { count: total }) : "\u00a0"}</p>
                    )}
                </TableFooter>
            </TableCard>
        </>
    );
}

/** A document whose questions the reader is still answering. */
function PreparingRow({ interview }: { interview: ListedInterview }) {
    const { t, i18n } = useTranslation();
    const { id, project, kind, answers, updatedAt } = interview;
    const title = interview.title ?? t("projects.newDocument");
    return (
        <TableRow className="relative">
            <TableCell>
                <div className="flex items-center gap-3.5">
                    <DocumentIcon kind={kind ?? "other"} />
                    <div className="flex min-w-0 flex-col gap-0.5">
                        <Link
                            to="/projects/$id/new"
                            params={{ id: project.id }}
                            search={{ interview: id }}
                            title={title}
                            className={titleClass}
                        >
                            {title}
                        </Link>
                        <span className="truncate text-sm font-medium text-muted tabular-nums">
                            {t("documents.answers", { count: answers })}
                        </span>
                    </div>
                </div>
            </TableCell>
            <TableCell className="text-sm font-medium max-md:basis-full">
                <Link
                    to="/projects/$id"
                    params={{ id: project.id }}
                    title={project.name}
                    className={projectClass}
                >
                    {project.name}
                </Link>
            </TableCell>
            <TableCell>
                <DocumentBadge status="preparing" />
            </TableCell>
            <TableCell className="text-sm font-medium text-muted max-md:hidden">
                {t("documents.noIssues")}
            </TableCell>
            <TableCell className="text-sm font-medium text-muted">
                <time dateTime={updatedAt.toISOString()}>{timeAgo(updatedAt, i18n.resolvedLanguage)}</time>
            </TableCell>
            <TableCell>
                <div className={`${overClass} flex justify-end`}>
                    <PreparingMenu projectId={project.id} interview={interview} className="hover:bg-ink/6" />
                </div>
            </TableCell>
        </TableRow>
    );
}
