import { useTranslation } from "react-i18next";
import type { DocumentStatus, Project } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { Badge } from "@ouvrage/ui/table";

const PROJECT_TONES = {
    notStarted: "neutral",
    inProgress: "waiting",
    attention: "negative",
    complete: "positive",
} as const;

export function ProjectBadge({ project: { status, issues } }: { project: Project }) {
    const { t } = useTranslation();
    return (
        <Badge tone={PROJECT_TONES[status]}>
            {status === "attention"
                ? t("projects.issues", { count: issues })
                : t(`projects.statuses.${status}`)}
        </Badge>
    );
}

const DOCUMENT_TONES = {
    preparing: "neutral",
    draft: "waiting",
    review: "positive",
    approved: "positive",
} as const;

/** `preparing`: its questions are still being answered, there is no text yet. */
export function DocumentBadge({ status }: { status: DocumentStatus | "preparing" }) {
    const { t } = useTranslation();
    return (
        <Badge tone={DOCUMENT_TONES[status]} dot={status === "approved"}>
            {t(`documentStatuses.${status}`)}
        </Badge>
    );
}

/** The furthest along first. */
const SEGMENTS: [DocumentStatus, string][] = [
    ["approved", "bg-positive"],
    ["review", "bg-positive/45"],
    ["draft", "bg-waiting/60"],
];

/** How many of the project's documents are approved, over a bar with a piece for each of them. */
export function ProjectProgress({ project, className }: { project: Project; className?: string }) {
    const { t } = useTranslation();
    const { documents } = project;
    const approved = documents.filter(({ status }) => status === "approved").length;
    return (
        <div className={cn("flex flex-col gap-1.5 font-display text-sm tabular-nums", className)}>
            <p className="truncate font-semibold">
                {documents.length
                    ? t("projects.approved", { approved, count: documents.length })
                    : t("projects.noDocuments")}
            </p>
            <div aria-hidden="true" className="flex h-1.5 gap-1">
                {SEGMENTS.flatMap(([status, fill]) =>
                    documents
                        .filter((document) => document.status === status)
                        .map(({ id }) => (
                            <span
                                key={id}
                                className={cn(
                                    "flex-1 origin-left animate-grow-across rounded-full motion-reduce:animate-none",
                                    fill,
                                )}
                            />
                        )),
                )}
                {!documents.length && <span className="flex-1 rounded-full bg-graphite/10" />}
            </div>
        </div>
    );
}
