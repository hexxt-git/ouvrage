import { useState } from "react";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { LOG_MODULES, logModuleOf, type LogModule } from "@ouvrage/shared";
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
    TableToolbar,
} from "@ouvrage/ui/table";
import { VirtualRows } from "@ouvrage/ui/virtual-rows";
import { SearchInput } from "@/components/common/search-input";
import { useTRPC } from "@/trpc";
import type { LogsView } from "./logs-view";

const COLUMN_COUNT = 4;
const ROW_HEIGHT = 48;
const cellClass = "h-12 text-sm";
const SKELETON_CELLS = [
    <div className="flex items-center gap-2.5">
        <Skeleton className="size-7 rounded-full" />
        <Skeleton className="h-5 w-32" />
    </div>,
    <Skeleton className="h-5 w-3/5" />,
    <Skeleton className="h-6 w-20 rounded-full" />,
    <Skeleton className="h-5 w-36" />,
];

/** Everything that happened in the workspace, newest first, loading further back as it scrolls. */
export function LogsTable({
    view,
    onViewChange,
}: {
    view: LogsView;
    onViewChange: (view: LogsView) => void;
}) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const [query, setQuery] = useState("");
    const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
    const { module } = view;
    const search = query.trim();

    const logs = useInfiniteQuery(
        trpc.logs.list.infiniteQueryOptions(
            { module, search },
            { getNextPageParam: (page) => page.next, placeholderData: keepPreviousData },
        ),
    );
    const entries = logs.data?.pages.flatMap((page) => page.entries) ?? [];
    const total = logs.data?.pages[0]?.total ?? 0;

    const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
    const time = new Intl.DateTimeFormat(i18n.resolvedLanguage, { hour: "numeric", minute: "2-digit" });
    const number = new Intl.NumberFormat(i18n.resolvedLanguage);

    const toTop = () => {
        if (scroller) scroller.scrollTop = 0;
    };

    return (
        <TableCard>
            <TableToolbar>
                <SearchInput
                    label={t("logs.search")}
                    value={query}
                    onValueChange={(value) => {
                        setQuery(value);
                        toTop();
                    }}
                    className="min-w-60 flex-1 max-md:min-w-0"
                    inputClassName="h-11 border-table-line"
                />
                <Select
                    value={module ?? "all"}
                    onValueChange={(value) => {
                        if (!value) return;
                        onViewChange({ module: value === "all" ? undefined : (value as LogModule) });
                        toTop();
                    }}
                >
                    <SelectTrigger
                        aria-label={t("logs.filterModule")}
                        className="h-11 w-auto min-w-44 border-table-line text-sm max-md:min-w-36"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">{t("logs.allModules")}</SelectItem>
                        {LOG_MODULES.map((item) => (
                            <SelectItem key={item} value={item}>
                                {t(`logs.modules.${item}`)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </TableToolbar>
            <Table
                scrollRef={setScroller}
                aria-label={t("logs.title")}
                aria-rowcount={total + 1}
                aria-busy={logs.isFetching}
                stacked
                className="table-fixed [--lead:2.375rem] md:min-w-190"
            >
                <TableHead>
                    <tr aria-rowindex={1}>
                        <TableHeader className="w-[28%]">{t("logs.columns.person")}</TableHeader>
                        <TableHeader>{t("logs.columns.activity")}</TableHeader>
                        <TableHeader className="w-44">{t("logs.columns.module")}</TableHeader>
                        <TableHeader className="w-52">{t("logs.columns.date")}</TableHeader>
                    </tr>
                </TableHead>
                {entries.length ? (
                    <VirtualRows
                        count={entries.length}
                        scroller={scroller}
                        estimateRowHeight={ROW_HEIGHT}
                        columnCount={COLUMN_COUNT}
                        getKey={(index) => entries[index]!.id}
                        canLoadMore={logs.hasNextPage && !logs.isFetching}
                        onLoadMore={() => void logs.fetchNextPage()}
                    >
                        {(index, rowProps) => {
                            const entry = entries[index]!;
                            return (
                                <TableRow key={entry.id} {...rowProps}>
                                    <TableCell className={cellClass}>
                                        <span className="flex items-center gap-2.5">
                                            <Avatar
                                                name={entry.actorName}
                                                email={entry.actorEmail}
                                                className="size-7 text-[10px]"
                                            />
                                            <span className="truncate font-semibold">{entry.actorName}</span>
                                        </span>
                                    </TableCell>
                                    <TableCell className={`${cellClass} max-md:basis-full`}>
                                        <span className="flex items-baseline gap-2">
                                            <span className="shrink-0 font-semibold">
                                                {t(`logs.actions.${entry.action}`)}
                                            </span>
                                            <span className="truncate font-medium text-muted">
                                                {entry.subject}
                                            </span>
                                        </span>
                                    </TableCell>
                                    <TableCell className={`${cellClass} max-md:hidden`}>
                                        <Badge className="h-6">
                                            {t(`logs.modules.${logModuleOf(entry.action)}`)}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="h-12 text-sm font-medium whitespace-nowrap text-ink-soft max-md:text-[13px] max-md:text-muted">
                                        <time dateTime={entry.createdAt.toISOString()} className="flex gap-2">
                                            {date.format(entry.createdAt)}
                                            <span className="text-muted">{time.format(entry.createdAt)}</span>
                                        </time>
                                    </TableCell>
                                </TableRow>
                            );
                        }}
                    </VirtualRows>
                ) : (
                    <tbody>
                        {logs.isFetching ? (
                            <TableSkeleton rows={10} cells={SKELETON_CELLS} cellClassName={cellClass} />
                        ) : (
                            <TableEmpty colSpan={COLUMN_COUNT}>
                                {t(
                                    logs.isError
                                        ? "logs.failed"
                                        : module || search
                                          ? "logs.empty"
                                          : "logs.none",
                                )}
                            </TableEmpty>
                        )}
                    </tbody>
                )}
            </Table>
            <TableFooter className="font-display text-sm font-medium text-muted">
                {logs.isPending ? (
                    <Skeleton className="my-0.5 w-36" />
                ) : (
                    <p>
                        {entries.length > 0
                            ? t("logs.showing", {
                                  shown: number.format(entries.length),
                                  total: number.format(total),
                              })
                            : "\u00a0"}
                    </p>
                )}
                {logs.isFetchingNextPage && <p>{t("logs.loadingMore")}</p>}
            </TableFooter>
        </TableCard>
    );
}
