import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { TRPCClientError } from "@trpc/client";
import { useTranslation } from "react-i18next";
import { SOURCE_BYTES_MAX } from "@ouvrage/shared";
import { FileIcon } from "@ouvrage/ui/file-icon";
import { FileInput, FileInputDropzone, FileInputTrigger } from "@ouvrage/ui/file-input";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import {
    Avatar,
    Table,
    TableCard,
    TableCell,
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
    TableSkeleton,
} from "@ouvrage/ui/table";
import { toast } from "@ouvrage/ui/toast";
import { LoadMore } from "@/components/common/load-more";
import { fileSize, fileTypes } from "@/components/interview/inputs/files-input";
import { PageHeader } from "@/components/shell/page-header";
import { localeOf } from "@/i18n";
import { upload } from "@/libs/upload";
import { useTRPC, useTRPCClient } from "@/trpc";
import { AUDITABLE_FILES, AuditResult } from "./audit-parts";

const COLUMN_COUNT = 3;
const SKELETON_CELLS = [
    <div className="flex items-center gap-3.5">
        <Skeleton className="h-10 w-8" />
        <div className="flex flex-col gap-2">
            <Skeleton className="w-56" />
            <Skeleton className="h-3.5 w-40" />
        </div>
    </div>,
    <Skeleton className="h-7 w-36 rounded-full" />,
    <div className="flex items-center gap-2.5">
        <Skeleton className="size-7 rounded-full" />
        <Skeleton className="w-28" />
    </div>,
];

/** The workspace's audits, and the way to start one: a cahier des charges dropped or picked is read, then opened. */
export function AuditPage() {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const client = useTRPCClient();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const locale = localeOf(i18n.resolvedLanguage);
    const audits = useInfiniteQuery(
        trpc.audits.list.infiniteQueryOptions({}, { getNextPageParam: (page) => page.next }),
    );
    const listed = audits.data?.pages.flatMap((page) => page.audits);
    const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    const start = useMutation({
        mutationFn: async (file: File) => {
            const { key, name } = await upload(client, file);
            return client.audits.create.mutate({ file: { key, name }, locale });
        },
        onSuccess: ({ id }) => {
            void queryClient.invalidateQueries({ queryKey: trpc.audits.pathKey() });
            void navigate({ to: "/audit/$id", params: { id } });
        },
        onError: (error, { name }) =>
            toast.error(t("audit.notUploaded", { name }), {
                description:
                    error instanceof TRPCClientError && error.data?.code === "PRECONDITION_FAILED"
                        ? t("audit.unavailable")
                        : t("common.tryAgain"),
            }),
    });

    return (
        <FileInput
            aria-label={t("audit.upload")}
            accept={AUDITABLE_FILES}
            minSize={1}
            maxSize={SOURCE_BYTES_MAX}
            value={[]}
            disabled={start.isPending}
            onValueChange={(files, details) => {
                details.cancel();
                if (files[0]) start.mutate(files[0]);
            }}
            onReject={() =>
                toast.error(
                    t("audit.rejected", {
                        types: fileTypes(AUDITABLE_FILES, t),
                        size: fileSize(SOURCE_BYTES_MAX, i18n.resolvedLanguage),
                    }),
                )
            }
            className="flex min-h-0 flex-1 flex-col gap-5.5 max-md:gap-4"
        >
            <PageHeader
                title={t("audit.title")}
                subtitle={t("audit.subtitle")}
                actions={
                    <FileInputTrigger variant="primary" size="lg">
                        <Icon name="upload" />
                        {start.isPending ? t("audit.uploading") : t("audit.upload")}
                    </FileInputTrigger>
                }
            />
            <TableCard className="min-h-0 flex-1">
                <Table
                    aria-label={t("audit.list")}
                    aria-busy={audits.isPending}
                    stacked
                    className="table-fixed [--lead:2.875rem] md:min-w-190"
                >
                    <TableHead className="bg-surface">
                        <tr>
                            <TableHeader>{t("audit.columns.document")}</TableHeader>
                            <TableHeader className="w-64">{t("audit.columns.result")}</TableHeader>
                            <TableHeader className="w-56">{t("audit.columns.by")}</TableHeader>
                        </tr>
                    </TableHead>
                    <tbody>
                        {listed?.map((audit) => (
                            <TableRow key={audit.id} className="relative">
                                <TableCell>
                                    <div className="flex items-center gap-3.5">
                                        <FileIcon glyph="document-inspect" />
                                        <div className="flex min-w-0 flex-col gap-0.5">
                                            <Link
                                                to="/audit/$id"
                                                params={{ id: audit.id }}
                                                className="truncate text-[16px] font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                                            >
                                                {audit.title ?? audit.name}
                                            </Link>
                                            <span className="truncate text-sm font-medium text-muted">
                                                {audit.name}
                                                {audit.status === "ready" &&
                                                    ` · ${t(audit.confirmed ? "audit.factsConfirmed" : "audit.factsToConfirm")}`}
                                            </span>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <AuditResult audit={audit} />
                                </TableCell>
                                <TableCell className="text-sm font-medium text-ink-soft">
                                    <span className="flex items-center gap-2.5">
                                        {audit.createdBy && (
                                            <Avatar
                                                {...audit.createdBy}
                                                className="relative z-[1] size-7 text-[10px] max-md:hidden"
                                            />
                                        )}
                                        <span className="flex min-w-0 flex-col leading-4.5">
                                            <span className="truncate max-md:sr-only">
                                                {audit.createdBy?.name}
                                            </span>
                                            <time
                                                dateTime={audit.createdAt.toISOString()}
                                                className="text-muted"
                                            >
                                                {date.format(audit.createdAt)}
                                            </time>
                                        </span>
                                    </span>
                                </TableCell>
                            </TableRow>
                        ))}
                        {audits.hasNextPage && (
                            <LoadMore
                                row
                                loaded={listed?.length ?? 0}
                                onReach={() => {
                                    if (!audits.isFetching) void audits.fetchNextPage();
                                }}
                            />
                        )}
                        {(audits.isPending || audits.isFetchingNextPage) && (
                            <TableSkeleton rows={audits.isPending ? 6 : 2} cells={SKELETON_CELLS} />
                        )}
                        {(audits.isError || listed?.length === 0) && (
                            <TableEmpty colSpan={COLUMN_COUNT}>
                                {t(audits.isError ? "audit.failed" : "audit.none")}
                            </TableEmpty>
                        )}
                    </tbody>
                </Table>
            </TableCard>
            <FileInputDropzone
                target="document"
                className="pointer-events-none absolute inset-2.5 z-10 hidden items-center justify-center rounded-panel border-2 border-dashed border-link bg-surface/90 font-display text-xl font-bold text-ink data-dragging:flex"
            >
                {t("audit.dropHint")}
            </FileInputDropzone>
        </FileInput>
    );
}
