import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Avatar } from "@ouvrage/ui/table";
import { timeAgo } from "@/libs/time-ago";
import { useTRPC } from "@/trpc";
import { Card, CardEmpty, CardLink, CardList, CardListSkeleton } from "@/components/common/card";

const SHOWN = 10;

/** The last few entries of the workspace log. */
export function RecentActivity() {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const logs = useQuery(trpc.logs.list.queryOptions({}));
    const shown = logs.data?.entries.slice(0, SHOWN) ?? [];

    return (
        <Card
            title={t("overview.activity")}
            action={<CardLink to="/logs">{t("overview.viewLogs")}</CardLink>}
        >
            {logs.isPending ? (
                <CardListSkeleton lead="person" />
            ) : shown.length ? (
                <CardList>
                    {shown.map((entry) => (
                        <li
                            key={entry.id}
                            className="flex items-center gap-3 border-b border-table-line px-5.5 py-3 last:border-b-0 max-md:px-4"
                        >
                            <Avatar
                                name={entry.actorName}
                                email={entry.actorEmail}
                                className="size-9 text-xs"
                            />
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                <span className="flex items-baseline justify-between gap-3">
                                    <span className="truncate text-[15px] leading-5 font-semibold text-ink">
                                        {entry.actorName}
                                    </span>
                                    <time
                                        dateTime={entry.createdAt.toISOString()}
                                        className="shrink-0 text-[13px] font-medium text-muted tabular-nums"
                                    >
                                        {timeAgo(entry.createdAt, i18n.resolvedLanguage)}
                                    </time>
                                </span>
                                <span className="truncate text-sm font-medium text-muted">
                                    {[t(`logs.actions.${entry.action}`), entry.subject]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </span>
                            </span>
                        </li>
                    ))}
                </CardList>
            ) : (
                <CardEmpty>{t(logs.isError ? "logs.failed" : "overview.noActivity")}</CardEmpty>
            )}
        </Card>
    );
}
