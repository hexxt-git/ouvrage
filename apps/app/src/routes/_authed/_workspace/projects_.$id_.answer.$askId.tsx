import { createFileRoute } from "@tanstack/react-router";
import { SentPage } from "@/components/interview/sent-page";

export const Route = createFileRoute("/_authed/_workspace/projects_/$id_/answer/$askId")({
    component: AnswerRoute,
});

function AnswerRoute() {
    const { id, askId } = Route.useParams();
    return <SentPage key={askId} projectId={id} askId={askId} />;
}
