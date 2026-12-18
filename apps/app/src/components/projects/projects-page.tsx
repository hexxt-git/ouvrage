import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonClass } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Loading } from "@/components/common/loading";
import { LoadMore } from "@/components/common/load-more";
import { SearchInput } from "@/components/common/search-input";
import { PageHeader } from "@/components/shell/page-header";
import { ProjectCard, ProjectCardSkeletons } from "./project-card";
import type { ProjectsView } from "./projects-view";
import { StatusFilter } from "./status-filter";
import { useProjects } from "./use-projects";

const gridClass =
    "-mb-7 grid min-h-60 flex-1 auto-rows-max grid-cols-[repeat(auto-fill,minmax(min(17rem,100%),1fr))] content-start gap-4 pb-4";

/** Every project of the workspace: filter by status, search, and start a new one. Only the cards scroll. */
export function ProjectsPage({
    view,
    onViewChange,
}: {
    view: ProjectsView;
    onViewChange: (view: ProjectsView) => void;
}) {
    const { t } = useTranslation();
    const [query, setQuery] = useState("");
    const archived = view.archived ?? false;
    const { projects, counts, archivedCount, total, failed, hasMore, loadingMore, loadMore } = useProjects({
        status: view.status,
        archived,
        search: query,
    });

    return (
        <>
            <PageHeader
                title={t("projects.title")}
                subtitle={
                    failed ? undefined : total === undefined ? (
                        <Skeleton className="my-0.5 w-64" />
                    ) : (
                        t("projects.subtitle", { count: total })
                    )
                }
                actions={
                    <>
                        <SearchInput
                            label={t("projects.search")}
                            value={query}
                            onValueChange={setQuery}
                            className="w-72 max-w-full"
                            inputClassName="border-edge"
                        />
                        <Link to="/projects/new" className={buttonClass("primary", "lg", "shrink-0")}>
                            <Icon name="add" />
                            {t("projects.new")}
                        </Link>
                    </>
                }
            />
            <StatusFilter
                status={view.status}
                counts={counts}
                onStatusChange={(status) => onViewChange({ status })}
                archive={{
                    shown: archived,
                    count: archivedCount,
                    onShow: () => onViewChange({ archived: true }),
                }}
                className="rise [--rise-delay:50ms]"
            />
            {projects?.length ? (
                <ul
                    key={archived ? "archived" : view.status}
                    className={cn(gridClass, "rise-each relative overflow-y-auto")}
                >
                    {projects.map((project) => (
                        <ProjectCard key={project.id} project={project} archived={archived} />
                    ))}
                    {loadingMore && <ProjectCardSkeletons count={4} />}
                    {hasMore && <LoadMore loaded={projects.length} onReach={loadMore} />}
                </ul>
            ) : projects || failed ? (
                <p className="rise rounded-panel border border-table-line px-5 py-16 text-center font-display text-subtitle font-medium text-balance text-muted">
                    {t(
                        failed
                            ? "projects.failed"
                            : archived && !query.trim()
                              ? "projects.archive.empty"
                              : total || archived
                                ? "projects.noMatch"
                                : "projects.empty",
                    )}
                </p>
            ) : (
                <Loading className={cn(gridClass, "overflow-hidden")}>
                    <ProjectCardSkeletons count={8} />
                </Loading>
            )}
        </>
    );
}
