import { createFileRoute } from "@tanstack/react-router";
import { AuditReportPage } from "@/components/audit/audit-report-page";

export const Route = createFileRoute("/_authed/_workspace/audit_/$id")({
    component: AuditReportRoute,
});

function AuditReportRoute() {
    const { id } = Route.useParams();
    return <AuditReportPage key={id} id={id} />;
}
