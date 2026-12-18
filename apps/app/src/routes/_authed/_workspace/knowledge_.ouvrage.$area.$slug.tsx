import { createFileRoute } from "@tanstack/react-router";
import { EntryPage } from "@/components/knowledge/entry-page";

export const Route = createFileRoute("/_authed/_workspace/knowledge_/ouvrage/$area/$slug")({
    component: EntryRoute,
});

function EntryRoute() {
    const { area, slug } = Route.useParams();
    return <EntryPage key={slug} id={`${area}/${slug}`} />;
}
