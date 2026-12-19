import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { ProjectDetails } from "@ouvrage/shared";
import { Button, buttonClass } from "@ouvrage/ui/button";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Badge } from "@ouvrage/ui/table";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ouvrage/ui/tabs";
import { Card, CardEmpty, CardList, CardRowSkeletons } from "@/components/common/card";
import { IssueRow } from "@/components/common/issue-row";
import { Loading } from "@/components/common/loading";
import { ProjectKnowledge } from "@/components/knowledge/project-knowledge";
import { SourceDrop } from "@/components/knowledge/source-parts";
import { useAdding } from "@/components/knowledge/use-adding";
import { BreadcrumbBar } from "@/components/shell/breadcrumb-bar";
import { timeAgo } from "@/libs/time-ago";
import { useTRPC } from "@/trpc";
import { ProjectAbout } from "./project-about";
import { ProjectBanner } from "./project-banner";
import { ProjectDocuments } from "./project-documents";
import { ProjectMenu, useArchive } from "./project-menu";
import { PROJECT_LISTS, type ProjectList, type ProjectView } from "./project-view";

const columnsClass = "grid gap-4 xl:min-h-0 xl:flex-1 xl:grid-cols-[1.48fr_1fr] xl:grid-rows-[minmax(0,1fr)]";

/** One project: how far along it is, over its documents, issues and files, and what it is about beside them. */
export function ProjectPage({
    id,
    view,
    onViewChange,
}: {
    id: string;
    view: ProjectView;
    onViewChange: (view: ProjectView) => void;
}) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const { data: project, isError } = useQuery(trpc.projects.get.queryOptions({ id }));
    const crumbs = (name: ReactNode, actions?: ReactNode) => (
        <BreadcrumbBar to="/projects" parent={t("projects.title")} actions={actions}>
            {name}
        </BreadcrumbBar>
    );
    if (isError) return crumbs(<h1 className="truncate">{t("projects.notFound")}</h1>);
    if (!project) {
        return (
            <>
                {crumbs(<Skeleton className="w-40" />)}
                <ProjectPageSkeleton />
            </>
        );
    }
    const { archivedAt } = project;
    return (
        <>
            {crumbs(
                <span className="flex items-center gap-3">
                    <h1 className="truncate">{project.name}</h1>
                    {archivedAt && <Badge>{t("projects.archive.badge")}</Badge>}
                </span>,
                <ProjectMenu
                    project={project}
                    details={project}
                    archived={Boolean(archivedAt)}
                    className="-me-2"
                />,
            )}
            <div className="flex min-h-0 flex-1 flex-col gap-4">
                {archivedAt ? (
                    <ArchivedNote project={project} at={archivedAt} />
                ) : (
                    <ProjectBanner project={project} />
                )}
                <ProjectWork
                    project={project}
                    list={view.list ?? "documents"}
                    onListChange={(list) => onViewChange({ list: list === "documents" ? undefined : list })}
                />
            </div>
        </>
    );
}

/** Says that a project put away can only be read, and brings it back. */
function ArchivedNote({ project, at }: { project: ProjectDetails; at: Date }) {
    const { t, i18n } = useTranslation();
    const { archive, pending } = useArchive();
    return (
        <section className="flex shrink-0 items-center gap-4 rounded-card bg-band py-3 ps-5 pe-3 font-display">
            <Icon name="archive" className="size-5 text-ink-soft" />
            <p className="min-w-0 flex-1 text-sm font-medium text-pretty text-ink-soft">
                {t("projects.archive.note", { time: timeAgo(at, i18n.resolvedLanguage) })}
            </p>
            <Button
                variant="outline"
                className="shrink-0 bg-surface"
                disabled={pending}
                onClick={() => archive(project, false)}
            >
                {t("projects.archive.restore")}
            </Button>
        </section>
    );
}

/** The project's lists beside what it is about. A file dropped anywhere is added to the project. */
function ProjectWork({
    project,
    list,
    onListChange,
}: {
    project: ProjectDetails;
    list: ProjectList;
    onListChange: (list: ProjectList) => void;
}) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const { id, documents, interviews = [], openIssues, archivedAt } = project;
    const { uploading, add } = useAdding(id);
    const { data: knowledge } = useQuery(trpc.knowledge.ofProject.queryOptions({ projectId: id }));
    const counts: Record<ProjectList, number | undefined> = {
        documents: documents.length + interviews.length,
        issues: openIssues.length,
        files: knowledge && knowledge.sources.length + uploading.length,
    };
    const panelClass = "flex min-h-0 flex-1 flex-col";
    const content = (
        <>
            <Card>
                <Tabs
                    value={list}
                    onValueChange={(value) => onListChange(value as ProjectList)}
                    className={panelClass}
                >
                    <TabsList
                        aria-label={t("projects.lists.label")}
                        end={
                            list === "files" &&
                            !archivedAt && (
                                <Link
                                    to="/knowledge/note"
                                    search={{ project: id }}
                                    className={buttonClass("ghost", "md", "-me-2.5 shrink-0 px-3 text-sm")}
                                >
                                    {t("knowledge.add")}
                                </Link>
                            )
                        }
                    >
                        {PROJECT_LISTS.map((name) => (
                            <TabsTab key={name} value={name}>
                                {t(`projects.lists.${name}`)}{" "}
                                <span className="ms-1 text-[13px] tabular-nums">{counts[name]}</span>
                            </TabsTab>
                        ))}
                    </TabsList>
                    <TabsPanel value="documents" className={panelClass}>
                        <ProjectDocuments project={project} />
                    </TabsPanel>
                    <TabsPanel value="issues" className={panelClass}>
                        {openIssues.length ? (
                            <CardList>
                                {openIssues.map((issue) => (
                                    <li key={issue.id} className="border-b border-table-line last:border-b-0">
                                        <IssueRow issue={issue} inProject />
                                    </li>
                                ))}
                            </CardList>
                        ) : (
                            <CardEmpty>{t("projects.noIssues")}</CardEmpty>
                        )}
                    </TabsPanel>
                    <TabsPanel value="files" className={panelClass}>
                        <ProjectKnowledge projectId={id} />
                    </TabsPanel>
                </Tabs>
            </Card>
            <ProjectAbout project={project} />
        </>
    );
    if (archivedAt) return <div className={columnsClass}>{content}</div>;
    return (
        <SourceDrop
            hint={t("knowledge.dropHere")}
            onFiles={(files) => {
                add(files);
                onListChange("files");
            }}
            className={columnsClass}
        >
            {content}
        </SourceDrop>
    );
}

function ProjectPageSkeleton() {
    return (
        <Loading className="flex min-h-0 flex-1 flex-col gap-4">
            <Skeleton className="h-42.5 shrink-0 rounded-panel bg-brand/60 short:h-38" />
            <div className={columnsClass}>
                <div className="flex min-h-0 flex-col overflow-hidden rounded-panel border border-line">
                    <div className="flex h-13.5 shrink-0 items-center bg-strip px-5.5">
                        <Skeleton className="h-5 w-64" />
                    </div>
                    <CardRowSkeletons count={4} />
                </div>
                <div className="flex min-h-0 flex-col overflow-hidden rounded-panel border border-line">
                    <div className="flex h-13.5 shrink-0 items-center px-5.5">
                        <Skeleton className="h-5 w-40" />
                    </div>
                    <div className="flex flex-col gap-3 border-t border-table-line p-5.5">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="w-full" />
                        <Skeleton className="w-4/5" />
                        <Skeleton className="mt-4 h-3.5 w-20" />
                        <Skeleton className="w-36" />
                    </div>
                </div>
            </div>
        </Loading>
    );
}
