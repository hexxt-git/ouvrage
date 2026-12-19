import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Issue, ReviewCategory } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Avatar } from "@ouvrage/ui/table";

export const ISSUE_FILLS: Record<ReviewCategory, string> = {
    ambiguity: "bg-chart-1",
    missing: "bg-chart-2",
    repetition: "bg-chart-3",
    contradiction: "bg-issue-contradiction",
    compliance: "bg-issue-compliance",
};

const rowClass =
    "flex items-center gap-3.5 px-5.5 py-3.5 max-md:px-4 transition-colors outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

/** An open issue, leading to its project, or to its document from a list of that project's own. */
export function IssueRow({ issue, inProject = false }: { issue: Issue; inProject?: boolean }) {
    const { t } = useTranslation();
    const { category, summary, document, section, project, owner } = issue;
    const content = (
        <>
            <span
                aria-hidden="true"
                className={cn(
                    "h-10 w-1.5 shrink-0 animate-grow-up rounded-xs motion-reduce:animate-none",
                    ISSUE_FILLS[category],
                )}
            />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="sr-only">{t(`overview.categories.${category}`)}</span>
                <span
                    className="truncate text-[15px] leading-5 font-semibold text-ink max-md:line-clamp-2 max-md:whitespace-normal"
                    title={summary}
                >
                    {summary}
                </span>
                <span className="truncate text-sm font-medium text-muted">
                    {document.title}, {section}
                    {!inProject && ` · ${project.name}`}
                </span>
            </span>
            <span>
                <span className="sr-only">{owner.name}</span>
                <Avatar {...owner} className="size-8 text-[11px]" />
            </span>
            <Icon name="chevron-down" className="-rotate-90 text-muted max-md:hidden rtl:rotate-90" />
        </>
    );
    return inProject ? (
        <Link
            to="/projects/$id/documents/$documentId"
            params={{ id: project.id, documentId: document.id }}
            className={rowClass}
        >
            {content}
        </Link>
    ) : (
        <Link to="/projects/$id" params={{ id: project.id }} className={rowClass}>
            {content}
        </Link>
    );
}
