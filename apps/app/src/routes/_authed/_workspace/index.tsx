import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authed/_workspace/")({
    beforeLoad: () => {
        throw redirect({ to: "/overview", replace: true });
    },
});
