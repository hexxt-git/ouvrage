import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { PROJECT_STATUSES, type Project, type ProjectStatus } from "@ouvrage/shared";
import { Icon } from "@ouvrage/ui/icon";
import { AvatarStack } from "@ouvrage/ui/table";
import { LoadMore } from "@/components/common/load-more";
import { ProjectBadge, ProjectProgress } from "@/components/projects/project-status";
import { StatusFilter } from "@/components/projects/status-filter";
import { useProjects } from "@/components/projects/use-projects";
import {
    CardEmpty,
    CardList,
    CardListSkeleton,
    CardRowSkeletons,
    filterTabClass,
} from "@/components/common/card";

const RUNNING = PROJECT_STATUSES.filter((status) => status !== "complete");

/** The projects still under way and how many documents of each are approved. */
export function RunningProjects({
    status,
    onStatusChange,
}: {
    status: ProjectStatus | undefined;
    onStatusChange: (status: ProjectStatus | undefined) => void;
}) {
    const { t } = useTranslation();
    const { projects, counts, total, failed, hasMore, loadingMore, loadMore } = useProjects({
        status,
        running: true,
    });
    if (failed) return <CardEmpty>{t("projects.failed")}</CardEmpty>;
    if (total === 0) return <CardEmpty>{t("projects.empty")}</CardEmpty>;
    return (
        <>
            <StatusFilter
                statuses={RUNNING}
                status={status}
                counts={counts}
                onStatusChange={onStatusChange}
                className="gap-2 px-5.5 py-4 max-md:px-4 max-md:py-3"
                tabClassName={filterTabClass}
            />
            {!projects && <CardListSkeleton lead="none" />}
            {projects?.length === 0 && (
                <CardEmpty>{t(status ? "projects.noMatch" : "projects.noneRunning")}</CardEmpty>
            )}
            {!!projects?.length && (
                <CardList>
                    {projects.map((project) => (
                        <li key={project.id} className="border-b border-table-line last:border-b-0">
                            <ProjectRow project={project} />
                        </li>
                    ))}
                    {loadingMore && <CardRowSkeletons count={2} lead="none" />}
                    {hasMore && <LoadMore loaded={projects.length} onReach={loadMore} />}
                </CardList>
            )}
        </>
    );
}

function ProjectRow({ project }: { project: Project }) {
    const { name, client, people } = project;
    return (
        <Link
            to="/projects/$id"
            params={{ id: project.id }}
            className="flex items-center gap-4 px-5.5 py-3.5 max-md:px-4 transition-colors outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[15px] leading-5 font-semibold text-ink" title={name}>
                    {name}
                </span>
                <span className="truncate text-sm font-medium text-muted">{client}</span>
            </span>
            <ProjectProgress
                project={project}
                className="w-36 shrink-0 text-[13px] text-ink-soft max-sm:hidden"
            />
            <span className="w-28 shrink-0 max-md:w-auto">
                <ProjectBadge project={project} />
            </span>
            <AvatarStack people={people} className="w-24 shrink-0 justify-end max-[1400px]:hidden" />
            <Icon name="chevron-down" className="-rotate-90 text-muted max-md:hidden rtl:rotate-90" />
        </Link>
    );
}
