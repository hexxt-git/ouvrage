import { createFileRoute } from "@tanstack/react-router";
import { KnowledgePage } from "@/components/knowledge/knowledge-page";
import { validateKnowledgeView } from "@/components/knowledge/knowledge-view";

export const Route = createFileRoute("/_authed/_workspace/knowledge")({
    validateSearch: validateKnowledgeView,
    component: KnowledgeRoute,
});

function KnowledgeRoute() {
    const navigate = Route.useNavigate();
    return (
        <KnowledgePage
            view={Route.useSearch()}
            onViewChange={(search) => void navigate({ search, replace: true, resetScroll: false })}
        />
    );
}
