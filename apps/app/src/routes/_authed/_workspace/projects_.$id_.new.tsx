import { createFileRoute } from "@tanstack/react-router";
import { InterviewPage } from "@/components/interview/interview-page";
import { validateInterviewView } from "@/components/interview/interview-view";

export const Route = createFileRoute("/_authed/_workspace/projects_/$id_/new")({
    validateSearch: validateInterviewView,
    component: NewDocumentRoute,
});

function NewDocumentRoute() {
    const { id } = Route.useParams();
    const navigate = Route.useNavigate();
    return (
        <InterviewPage
            key={id}
            projectId={id}
            view={Route.useSearch()}
            onViewChange={(search) => void navigate({ search, replace: true, resetScroll: false })}
            onFinished={(documentId) =>
                void navigate({
                    to: "/projects/$id/documents/$documentId",
                    params: { id, documentId },
                    search: {},
                    replace: true,
                })
            }
        />
    );
}
