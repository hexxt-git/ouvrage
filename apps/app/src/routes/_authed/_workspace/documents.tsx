import { createFileRoute } from "@tanstack/react-router";
import { DocumentsPage } from "@/components/documents/documents-page";
import { validateDocumentsView } from "@/components/documents/documents-view";

export const Route = createFileRoute("/_authed/_workspace/documents")({
    validateSearch: validateDocumentsView,
    component: DocumentsRoute,
});

function DocumentsRoute() {
    const view = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
        <DocumentsPage
            view={view}
            onViewChange={(search) => void navigate({ search, replace: true, resetScroll: false })}
        />
    );
}
