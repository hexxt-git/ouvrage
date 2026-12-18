import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { validateNoteView } from "@/components/knowledge/knowledge-view";
import { NotePage } from "@/components/knowledge/note-page";
import { useTRPC } from "@/trpc";

export const Route = createFileRoute("/_authed/_workspace/knowledge_/note")({
    validateSearch: validateNoteView,
    component: NoteRoute,
});

function NoteRoute() {
    const { me } = Route.useRouteContext();
    const { project: id } = Route.useSearch();
    const navigate = Route.useNavigate();
    const trpc = useTRPC();
    const { data } = useQuery(
        trpc.projects.get.queryOptions({ id: id ?? "" }, { enabled: id !== undefined }),
    );
    return (
        <NotePage
            project={id === undefined ? null : { id, name: data?.name ?? "…" }}
            draftKey={`note:${me.id}:${id ?? ""}`}
            onDone={() =>
                id === undefined
                    ? void navigate({ to: "/knowledge" })
                    : void navigate({ to: "/projects/$id", params: { id } })
            }
        />
    );
}
