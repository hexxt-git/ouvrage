import { createFileRoute, redirect } from "@tanstack/react-router";
import { InterviewPage } from "@/components/interview/interview-page";
import { validateInterviewView } from "@/components/interview/interview-view";

export const Route = createFileRoute("/_authed/_workspace/projects_/$id_/new")({
    validateSearch: validateInterviewView,
    beforeLoad: ({ params, search }) => {
        if (!search.interview)
            throw redirect({
                to: "/projects/$id/new",
                params,
                search: { ...search, interview: crypto.randomUUID() },
                replace: true,
            });
    },
    component: NewDocumentRoute,
});

function NewDocumentRoute() {
    const { id } = Route.useParams();
    const view = Route.useSearch();
    const navigate = Route.useNavigate();
    const interview = view.interview!;
    return (
        <InterviewPage
            key={`${id}/${interview}`}
            projectId={id}
            interviewId={interview}
            view={view}
            onViewChange={(search) =>
                void navigate({ search: { ...search, interview }, replace: true, resetScroll: false })
            }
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
