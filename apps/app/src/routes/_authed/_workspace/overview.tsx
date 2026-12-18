import { createFileRoute } from "@tanstack/react-router";
import { OverviewPage } from "@/components/overview/overview-page";

export const Route = createFileRoute("/_authed/_workspace/overview")({
    component: OverviewPage,
});
