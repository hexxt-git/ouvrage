import { createFileRoute } from "@tanstack/react-router";
import { ProjectPage } from "@/components/projects/project-page";

export const Route = createFileRoute("/_authed/_workspace/projects_/$id")({
    component: ProjectRoute,
});

function ProjectRoute() {
    return <ProjectPage id={Route.useParams().id} />;
}
