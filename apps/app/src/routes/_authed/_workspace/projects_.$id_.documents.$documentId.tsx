import { createFileRoute } from "@tanstack/react-router";
import { DocumentPage } from "@/components/editor/document-page";
import { validateDocumentView } from "@/components/editor/document-view";

export const Route = createFileRoute("/_authed/_workspace/projects_/$id_/documents/$documentId")({
    validateSearch: validateDocumentView,
    component: DocumentRoute,
});

function DocumentRoute() {
    const navigate = Route.useNavigate();
    return (
        <DocumentPage
            id={Route.useParams().documentId}
            view={Route.useSearch()}
            onViewChange={(search) => void navigate({ search, resetScroll: false })}
        />
    );
}
