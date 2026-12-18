import { createFileRoute } from "@tanstack/react-router";
import { ProjectPage } from "@/components/projects/project-page";
import { validateProjectView } from "@/components/projects/project-view";

export const Route = createFileRoute("/_authed/_workspace/projects_/$id")({
    validateSearch: validateProjectView,
    component: ProjectRoute,
});

function ProjectRoute() {
    const navigate = Route.useNavigate();
    return (
        <ProjectPage
            id={Route.useParams().id}
            view={Route.useSearch()}
            onViewChange={(search) => void navigate({ search, replace: true, resetScroll: false })}
        />
    );
}
