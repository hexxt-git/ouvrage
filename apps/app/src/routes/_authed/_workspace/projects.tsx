import { createFileRoute } from "@tanstack/react-router";
import { ProjectsPage } from "@/components/projects/projects-page";
import { validateProjectsView } from "@/components/projects/projects-view";

export const Route = createFileRoute("/_authed/_workspace/projects")({
    validateSearch: validateProjectsView,
    component: ProjectsRoute,
});

function ProjectsRoute() {
    const view = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
        <ProjectsPage
            view={view}
            onViewChange={(search) => void navigate({ search, replace: true, resetScroll: false })}
        />
    );
}
