import { useEffect, useEffectEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Interview } from "@ouvrage/shared";
import { Button, buttonClass } from "@ouvrage/ui/button";
import { SegmentedControl, SegmentedControlItem } from "@ouvrage/ui/segmented-control";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Loading } from "@/components/common/loading";
import { BreadcrumbBar } from "@/components/shell/breadcrumb-bar";
import { InterviewRecord } from "./interview-record";
import type { InterviewView } from "./interview-view";
import { useAnswering } from "./use-answering";
import { useInterview, type InterviewMoves } from "./use-interview";

/** A new document of a project, found out one question at a time. Everything is saved as it is typed. */
export function InterviewPage({
    projectId,
    interviewId,
    view,
    onViewChange,
    onFinished,
}: {
    projectId: string;
    interviewId: string;
    view: InterviewView;
    onViewChange: (view: InterviewView) => void;
    onFinished: (documentId: string) => void;
}) {
    const { t } = useTranslation();
    const moves = useInterview(projectId, interviewId);
    const { interview, notFound, unavailable, archived } = moves;
    const documentId = interview?.documentId;
    const open = useEffectEvent(onFinished);
    useEffect(() => {
        if (documentId) open(documentId);
    }, [documentId]);

    const page = (name: ReactNode, body: ReactNode, actions?: ReactNode) => (
        <div className="flex min-h-0 flex-1 flex-col">
            <BreadcrumbBar
                to="/projects"
                parent={t("projects.title")}
                trail={name ? [{ to: "/projects/$id", params: { id: projectId }, name }] : []}
                actions={actions}
            >
                <h1 className="truncate">
                    {t(notFound && !unavailable && !archived ? "projects.notFound" : "projects.newDocument")}
                </h1>
            </BreadcrumbBar>
            {body}
        </div>
    );

    if (unavailable)
        return page(
            null,
            <p className="m-auto max-w-100 text-center font-display text-[15px] font-medium text-balance text-muted">
                {t("interview.unavailable")}
            </p>,
        );
    if (archived)
        return page(
            null,
            <div className="m-auto flex max-w-100 flex-col items-center gap-5">
                <p className="text-center font-display text-[15px] font-medium text-balance text-muted">
                    {t("projects.archive.locked")}
                </p>
                <Link to="/projects/$id" params={{ id: projectId }} className={buttonClass("outline", "md")}>
                    {t("projects.archive.back")}
                </Link>
            </div>,
        );
    if (notFound) return page(null, null);
    if (!interview || documentId) return page(<Skeleton className="w-36" />, <InterviewSkeleton />);
    return (
        <Answers
            interview={interview}
            moves={moves}
            view={view}
            onViewChange={onViewChange}
            onFinished={onFinished}
            page={(body, actions) => page(interview.project.name, body, actions)}
        />
    );
}

function Answers({
    interview,
    moves,
    view,
    onViewChange,
    onFinished,
    page,
}: {
    interview: Interview;
    moves: InterviewMoves;
    view: InterviewView;
    onViewChange: (view: InterviewView) => void;
    onFinished: (documentId: string) => void;
    page: (body: ReactNode, actions: ReactNode) => ReactNode;
}) {
    const { t } = useTranslation();
    const answering = useAnswering({
        interview,
        moves,
        edit: view.edit,
        onEdit: (edit) => onViewChange({ ...view, edit }),
        onFinished,
    });
    return page(
        <div className="-mx-7 -mb-7 flex min-h-0 flex-1 flex-col lg:flex-row">
            {interview.kind && (
                <div className="flex shrink-0 border-b border-table-line px-7 py-2.5 lg:hidden">
                    <SegmentedControl
                        aria-label={t("interview.side.label")}
                        value={view.panel ? "document" : "questions"}
                        onValueChange={(side) =>
                            onViewChange({
                                ...view,
                                panel:
                                    side === "document" ? (interview.draft ? "draft" : "needs") : undefined,
                            })
                        }
                    >
                        {(["questions", "document"] as const).map((side) => (
                            <SegmentedControlItem
                                key={side}
                                value={side}
                                className="w-auto px-3.5 text-sm tracking-normal"
                            >
                                {t(`interview.side.${side}`)}
                            </SegmentedControlItem>
                        ))}
                    </SegmentedControl>
                </div>
            )}
            <InterviewRecord
                answering={answering}
                view={view}
                onViewChange={onViewChange}
                onFinished={onFinished}
            />
        </div>,
        interview.draft ? (
            <Button
                variant="outline"
                className="shrink-0"
                disabled={answering.waiting && !answering.thinking}
                onClick={() => void answering.finish()}
            >
                {t("interview.saveAsIs")}
            </Button>
        ) : (
            <Link
                to="/projects/$id"
                params={{ id: interview.project.id }}
                className={buttonClass("outline", "md", "shrink-0")}
            >
                {t("interview.later")}
            </Link>
        ),
    );
}

function InterviewSkeleton() {
    return (
        <Loading className="-mx-7 -mb-7 flex min-h-0 flex-1">
            <div className="m-auto flex w-full max-w-174 flex-col gap-6 px-7 pb-16">
                <div className="flex flex-col items-center gap-2.5">
                    <Skeleton className="my-0.5 h-7 w-2/5" />
                    <Skeleton className="my-0.5 w-3/5" />
                </div>
                <Skeleton className="h-52 rounded-card" />
            </div>
        </Loading>
    );
}
