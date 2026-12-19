import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Skeleton } from "@ouvrage/ui/skeleton";
import {
    Avatar,
    Badge,
    Table,
    TableCell,
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
    TableSkeleton,
} from "@ouvrage/ui/table";
import { LoadMore } from "@/components/common/load-more";
import type { ProjectTag } from "@ouvrage/shared";
import { ProjectTags } from "./project-tags";
import { SourceMenu } from "./source-menu";
import { SourceBadge, SourceIcon, SourceKind, type ListedSource } from "./source-parts";

const COLUMN_COUNT = 6;
const SKELETON_CELLS = [
    <div className="flex items-center gap-3.5">
        <Skeleton className="h-10 w-8" />
        <Skeleton className="h-6 w-60" />
    </div>,
    <Skeleton className="h-6 w-20" />,
    <Skeleton className="h-7 w-20 rounded-full" />,
    <Skeleton className="h-6 w-28" />,
    <div className="flex items-center gap-2.5">
        <Skeleton className="size-7 rounded-full" />
        <Skeleton className="h-6 w-24" />
    </div>,
    null,
];

/** The company's files and notes, those on their way first. */
export function SourceTable({
    sources,
    uploading,
    failed,
    searching,
    emptyText,
    onProject,
    more,
}: {
    /** Undefined while they load. `excerpt` is what to show of each. */
    sources: { item: ListedSource; excerpt: string }[] | undefined;
    uploading: { id: number; name: string }[];
    failed: boolean;
    searching: boolean;
    emptyText: string;
    /** A project's tag was pressed. */
    onProject: (project: ProjectTag) => void;
    /** Set while there are more to load. */
    more?: { loading: boolean; load: () => void };
}) {
    const { t, i18n } = useTranslation();
    const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
    return (
        <Table
            aria-label={t("knowledge.company")}
            aria-busy={!sources && !failed}
            stacked
            className="table-fixed [--lead:2.875rem] md:min-w-270"
        >
            <TableHead className="bg-surface">
                <tr>
                    <TableHeader>{t("knowledge.columns.name")}</TableHeader>
                    <TableHeader className="w-32">{t("knowledge.columns.kind")}</TableHeader>
                    <TableHeader className="w-40">{t("knowledge.columns.status")}</TableHeader>
                    <TableHeader className="w-56">{t("projects.title")}</TableHeader>
                    <TableHeader className="w-50">{t("knowledge.columns.added")}</TableHeader>
                    <TableHeader className="w-18">
                        <span className="sr-only">{t("knowledge.columns.actions")}</span>
                    </TableHeader>
                </tr>
            </TableHead>
            <tbody>
                {uploading.map(({ id, name }) => (
                    <TableRow key={`uploading-${id}`}>
                        <TableCell className="truncate font-semibold">{name}</TableCell>
                        <TableCell />
                        <TableCell>
                            <Badge tone="waiting" dot>
                                {t("knowledge.uploading")}
                            </Badge>
                        </TableCell>
                        <TableCell />
                        <TableCell />
                        <TableCell />
                    </TableRow>
                ))}
                {sources?.map(({ item, excerpt }) => (
                    <TableRow key={item.id} className="relative">
                        <TableCell>
                            <div className="flex items-center gap-3.5">
                                <SourceIcon file={item.file} />
                                <div className="flex min-w-0 flex-col gap-0.5">
                                    <Link
                                        to="/knowledge/company/$id"
                                        params={{ id: item.id }}
                                        className="truncate text-[16px] font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                                    >
                                        {item.title}
                                    </Link>
                                    {excerpt && (
                                        <span className="truncate text-sm font-medium text-muted">
                                            {excerpt}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </TableCell>
                        <TableCell className="text-sm font-medium whitespace-nowrap text-ink-soft">
                            <SourceKind file={item.file} />
                        </TableCell>
                        <TableCell>
                            <SourceBadge status={item.status} />
                        </TableCell>
                        <TableCell>
                            <ProjectTags
                                projects={item.projects}
                                max={1}
                                onPick={onProject}
                                className="flex-nowrap"
                            />
                        </TableCell>
                        <TableCell className="text-sm font-medium text-ink-soft">
                            <span className="flex items-center gap-2.5">
                                {item.addedBy && (
                                    <Avatar
                                        {...item.addedBy}
                                        className="relative z-[1] size-7 text-[10px] max-md:hidden"
                                    />
                                )}
                                <span className="flex min-w-0 flex-col leading-4.5">
                                    <span className="truncate max-md:sr-only">{item.addedBy?.name}</span>
                                    <time dateTime={item.createdAt.toISOString()} className="text-muted">
                                        {date.format(item.createdAt)}
                                    </time>
                                </span>
                            </span>
                        </TableCell>
                        <TableCell>
                            <div className="flex justify-end">
                                <SourceMenu source={item} />
                            </div>
                        </TableCell>
                    </TableRow>
                ))}
                {more && <LoadMore row loaded={sources?.length ?? 0} onReach={more.load} />}
                {more?.loading && <TableSkeleton rows={2} cells={SKELETON_CELLS} />}
                {!sources && !failed && <TableSkeleton rows={8} cells={SKELETON_CELLS} />}
                {(failed || (sources?.length === 0 && !uploading.length)) && (
                    <TableEmpty colSpan={COLUMN_COUNT}>
                        {failed ? t("knowledge.failed") : searching ? t("knowledge.noMatch") : emptyText}
                    </TableEmpty>
                )}
            </tbody>
        </Table>
    );
}
