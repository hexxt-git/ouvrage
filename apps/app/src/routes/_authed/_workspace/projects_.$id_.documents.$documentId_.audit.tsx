import { createFileRoute } from "@tanstack/react-router";
import { AuditReportPage } from "@/components/audit/audit-report-page";

export const Route = createFileRoute("/_authed/_workspace/projects_/$id_/documents/$documentId_/audit")({
    component: AuditReportRoute,
});

function AuditReportRoute() {
    const { documentId } = Route.useParams();
    return <AuditReportPage key={documentId} documentId={documentId} />;
}
