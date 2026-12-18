import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { KnowledgeEntrySummary } from "@ouvrage/shared";
import { Skeleton } from "@ouvrage/ui/skeleton";
import {
    Table,
    TableCell,
    TableEmpty,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
    TableSkeleton,
} from "@ouvrage/ui/table";
import { LoadMore } from "@/components/common/load-more";

const COLUMN_COUNT = 2;
const SKELETON_CELLS = [
    <div className="flex flex-col gap-2">
        <Skeleton className="w-64" />
        <Skeleton className="h-3.5 w-120 max-w-full" />
    </div>,
    <Skeleton className="w-28" />,
];

/** The entries that come with Ouvrage. */
export function EntryTable({
    entries,
    failed,
    searching,
    more,
}: {
    /** Undefined while they load. `excerpt` is what to show of each. */
    entries: { item: KnowledgeEntrySummary; excerpt: string }[] | undefined;
    failed: boolean;
    searching: boolean;
    /** Set while there are more to load. */
    more?: { loading: boolean; load: () => void };
}) {
    const { t } = useTranslation();
    return (
        <>
            <Table
                aria-label={t("knowledge.ouvrage")}
                aria-busy={!entries && !failed}
                className="min-w-160 table-fixed border-t border-table-line"
            >
                <TableHead>
                    <tr>
                        <TableHeader>{t("knowledge.columns.entry")}</TableHeader>
                        <TableHeader className="w-64">{t("knowledge.columns.area")}</TableHeader>
                    </tr>
                </TableHead>
                <tbody className="rise-each">
                    {entries?.map(({ item: { id, title, area }, excerpt }) => (
                        <TableRow key={id} className="relative">
                            <TableCell>
                                <div className="flex flex-col gap-0.5">
                                    <Link
                                        to="/knowledge/ouvrage/$area/$slug"
                                        params={{ area, slug: id.slice(area.length + 1) }}
                                        className="truncate text-[16px] font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                                    >
                                        {title}
                                    </Link>
                                    <span className="truncate text-sm font-medium text-muted" title={excerpt}>
                                        {excerpt}
                                    </span>
                                </div>
                            </TableCell>
                            <TableCell className="text-sm font-medium text-ink-soft">
                                {t(`knowledge.areas.${area}`)}
                            </TableCell>
                        </TableRow>
                    ))}
                    {more && <LoadMore row loaded={entries?.length ?? 0} onReach={more.load} />}
                    {more?.loading && <TableSkeleton rows={2} cells={SKELETON_CELLS} />}
                    {!entries && !failed && <TableSkeleton rows={6} cells={SKELETON_CELLS} />}
                    {(failed || entries?.length === 0) && (
                        <TableEmpty colSpan={COLUMN_COUNT}>
                            {t(
                                failed
                                    ? "knowledge.failed"
                                    : searching
                                      ? "knowledge.noMatch"
                                      : "knowledge.noEntries",
                            )}
                        </TableEmpty>
                    )}
                </tbody>
            </Table>
            <TableFooter className="font-display text-sm font-medium text-muted">
                <p>{t("knowledge.notAdvice")}</p>
            </TableFooter>
        </>
    );
}
