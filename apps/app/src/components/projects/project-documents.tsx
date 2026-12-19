import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { EditedDocument, OpenInterview, ProjectDetails, ProjectQuestion } from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import { Avatar } from "@ouvrage/ui/table";
import { CardEmpty, CardList } from "@/components/common/card";
import { timeAgo } from "@/libs/time-ago";
import { DocumentIcon } from "./document-icon";
import { DocumentMenu } from "./document-menu";
import { PreparingMenu } from "./preparing-menu";
import { DocumentBadge } from "./project-status";

const itemClass =
    "relative flex items-center border-b border-table-line pe-3 transition-colors last:border-b-0 hover:bg-hover";
const rowClass =
    "flex min-w-0 flex-1 items-center gap-3.5 py-3 ps-5.5 pe-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";
const titleClass = "truncate text-[15px] leading-5 font-semibold text-ink";
const noteClass = "truncate text-sm font-medium text-muted tabular-nums";

/** The questions sent to the reader, then the project's documents, those still being prepared first. */
export function ProjectDocuments({ project }: { project: ProjectDetails }) {
    const { t } = useTranslation();
    const { id, documents, interviews = [], questions, openIssues, canRemove = false, archivedAt } = project;
    const asked = questions.filter(({ mine }) => mine);
    if (!asked.length && !interviews.length && !documents.length)
        return <CardEmpty>{t("projects.noDocuments")}</CardEmpty>;
    return (
        <CardList>
            {asked.map((question) => (
                <QuestionRow key={question.id} project={id} question={question} />
            ))}
            {interviews.map((interview) => (
                <li key={interview.id} className={itemClass}>
                    <PreparingRow
                        project={id}
                        interview={interview}
                        sent={questions.filter(
                            ({ mine, interviewId }) => !mine && interviewId === interview.id,
                        )}
                    />
                    <PreparingMenu projectId={id} interview={interview} />
                </li>
            ))}
            {documents.map((document) => (
                <li key={document.id} className={itemClass}>
                    <DocumentRow
                        project={id}
                        document={document}
                        issues={openIssues.filter((issue) => issue.document.id === document.id).length}
                        sent={questions.filter(({ mine, documentId }) => !mine && documentId === document.id)}
                    />
                    {!archivedAt && <DocumentMenu document={document} canRemove={canRemove} />}
                </li>
            ))}
        </CardList>
    );
}

function QuestionRow({
    project,
    question: { id, prompt, title, from },
}: {
    project: string;
    question: ProjectQuestion;
}) {
    const { t } = useTranslation();
    const { name } = from;
    const label = t("interview.end.answer");
    return (
        <li className="flex items-center gap-3.5 border-b border-table-line px-5.5 py-3 last:border-b-0">
            <Avatar {...from} className="size-8 text-[11px]" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={titleClass} title={prompt}>
                    {prompt}
                </span>
                <span className={noteClass}>
                    {title ? t("projects.asksYouFor", { name, title }) : t("projects.asksYou", { name })}
                </span>
            </span>
            <Link
                to="/projects/$id/answer/$askId"
                params={{ id: project, askId: id }}
                aria-label={`${label}: ${prompt}`}
                className={buttonClass("outline", "md", "shrink-0")}
            >
                {label}
            </Link>
        </li>
    );
}

const askedIn = (questions: ProjectQuestion[]) =>
    [...new Set(questions.flatMap(({ to }) => to.map(({ name }) => name)))].join(", ");

/** A document whose questions are still being answered. */
function PreparingRow({
    project,
    interview: { id, title, kind, answers, updatedAt },
    sent,
}: {
    project: string;
    interview: OpenInterview;
    /** Its questions that wait for colleagues. */
    sent: ProjectQuestion[];
}) {
    const { t, i18n } = useTranslation();
    const name = title ?? t("projects.newDocument");
    const names = askedIn(sent);
    const note = [
        names && t("projects.waitingFor", { names }),
        t("projects.openInterview", { count: answers, time: timeAgo(updatedAt, i18n.resolvedLanguage) }),
    ];
    return (
        <Link
            to="/projects/$id/new"
            params={{ id: project }}
            search={{ interview: id }}
            title={name}
            className={rowClass}
        >
            <DocumentIcon kind={kind ?? "other"} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={titleClass}>{name}</span>
                <span className={noteClass}>{note.filter(Boolean).join(" · ")}</span>
            </span>
            <DocumentBadge status="preparing" />
        </Link>
    );
}

function DocumentRow({
    project,
    document: { id, title, kind, status, updatedAt },
    issues,
    sent,
}: {
    project: string;
    document: EditedDocument;
    issues: number;
    /** Its questions that wait for colleagues. */
    sent: ProjectQuestion[];
}) {
    const { t, i18n } = useTranslation();
    const names = askedIn(sent);
    const note = [
        names && t("projects.waitingFor", { names }),
        status === "review" && t("projects.toApprove"),
        issues > 0 && t("projects.toSettle", { count: issues }),
        t("projects.edited", { time: timeAgo(updatedAt, i18n.resolvedLanguage) }),
    ];
    return (
        <Link
            to="/projects/$id/documents/$documentId"
            params={{ id: project, documentId: id }}
            title={`${title}\n${t(`documentKinds.${kind}`)}`}
            className={rowClass}
        >
            <DocumentIcon kind={kind} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={titleClass}>{title}</span>
                <span className="sr-only">{t(`documentKinds.${kind}`)}</span>
                <span className={noteClass}>{note.filter(Boolean).join(" · ")}</span>
            </span>
            <DocumentBadge status={status} />
        </Link>
    );
}
