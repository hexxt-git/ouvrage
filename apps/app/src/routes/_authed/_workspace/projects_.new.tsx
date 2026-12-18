import { createFileRoute } from "@tanstack/react-router";
import { NewProjectPage, PROJECT_STEPS, type ProjectStep } from "@/components/projects/new-project-page";

export const Route = createFileRoute("/_authed/_workspace/projects_/new")({
    validateSearch: (search: Record<string, unknown>): { step?: ProjectStep } => ({
        step: PROJECT_STEPS.find((step) => step === search.step),
    }),
    component: NewProjectRoute,
});

function NewProjectRoute() {
    const { step } = Route.useSearch();
    const { me } = Route.useRouteContext();
    const navigate = Route.useNavigate();
    return (
        <NewProjectPage
            me={me}
            step={step}
            onStep={(next, options) => void navigate({ search: { step: next }, ...options })}
            onCreated={(id) => void navigate({ to: "/projects/$id", params: { id }, replace: true })}
        />
    );
}
