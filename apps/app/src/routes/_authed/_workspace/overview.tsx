import { createFileRoute } from "@tanstack/react-router";
import { OverviewPage } from "@/components/overview/overview-page";
import { validateOverviewView } from "@/components/overview/overview-view";

export const Route = createFileRoute("/_authed/_workspace/overview")({
    validateSearch: validateOverviewView,
    component: OverviewRoute,
});

function OverviewRoute() {
    const view = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
        <OverviewPage
            view={view}
            onViewChange={(search) => void navigate({ search, replace: true, resetScroll: false })}
        />
    );
}
