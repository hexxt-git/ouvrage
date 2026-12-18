import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LogsTable } from "@/components/logs/logs-table";
import { validateLogsView } from "@/components/logs/logs-view";
import { PageHeader } from "@/components/shell/page-header";

export const Route = createFileRoute("/_authed/_workspace/logs")({
    validateSearch: validateLogsView,
    component: LogsRoute,
});

function LogsRoute() {
    const { t } = useTranslation();
    const view = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
        <>
            <PageHeader title={t("logs.title")} subtitle={t("logs.subtitle")} />
            <LogsTable
                view={view}
                onViewChange={(search) => void navigate({ search, replace: true, resetScroll: false })}
            />
        </>
    );
}
