import { createFileRoute } from "@tanstack/react-router";
import { validateSourceView } from "@/components/knowledge/knowledge-view";
import { SourcePage } from "@/components/knowledge/source-page";

export const Route = createFileRoute("/_authed/_workspace/knowledge_/company/$id")({
    validateSearch: validateSourceView,
    component: SourceRoute,
});

function SourceRoute() {
    const { id } = Route.useParams();
    const navigate = Route.useNavigate();
    return (
        <SourcePage
            key={id}
            id={id}
            edit={Boolean(Route.useSearch().edit)}
            onEditChange={(edit) => void navigate({ search: { edit: edit || undefined }, replace: !edit })}
        />
    );
}
