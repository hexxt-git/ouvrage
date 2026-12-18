import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Project } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { AvatarStack, Badge } from "@ouvrage/ui/table";
import sheets from "@/assets/sheets.avif";
import { ProjectMenu } from "./project-menu";
import { ProjectBadge, ProjectProgress } from "./project-status";

/** A project as a cover over its name, how many of its documents are approved, and its people. */
export function ProjectCard({ project, archived = false }: { project: Project; archived?: boolean }) {
    const { t } = useTranslation();
    const { id, name, client, people } = project;
    return (
        <li className="group/item relative flex min-w-0">
            <Link
                to="/projects/$id"
                params={{ id }}
                className="group flex min-w-0 flex-1 flex-col overflow-hidden rounded-panel border border-table-line font-display transition-colors outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-ring"
            >
                <div
                    aria-hidden="true"
                    className={cn(
                        "relative h-36 shrink-0 overflow-hidden bg-brand",
                        archived && "opacity-55 grayscale",
                    )}
                >
                    <span className="absolute top-[30%] left-0 h-[26%] w-[38%] bg-block" />
                    <span className="absolute top-0 left-[38%] h-[30%] w-[30%] bg-block" />
                    <span className="absolute top-[56%] left-[22%] h-[22%] w-[46%] bg-block" />
                    <img
                        src={sheets}
                        alt=""
                        width={480}
                        height={556}
                        decoding="async"
                        className="absolute top-5 left-1/2 w-56 max-w-none -translate-x-1/2 transition-[translate] duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1 motion-reduce:transition-none"
                    />
                </div>
                <div className="flex flex-col gap-4 p-3.5">
                    <div className="flex flex-col gap-0.5">
                        <h2
                            className="truncate text-lg leading-6 font-bold tracking-[-0.01em] text-ink"
                            title={name}
                        >
                            {name}
                        </h2>
                        <p className="truncate text-sm font-medium text-muted">{client || "\u00a0"}</p>
                    </div>
                    <ProjectProgress project={project} className="text-[13px] text-ink-soft" />
                    <div className="flex items-center justify-between gap-3">
                        <AvatarStack people={people} />
                        {archived ? (
                            <Badge>{t("projects.archive.badge")}</Badge>
                        ) : (
                            <ProjectBadge project={project} />
                        )}
                    </div>
                </div>
            </Link>
            {/* Beside the link, not in it, and after it in the order of the Tab key. */}
            <ProjectMenu
                project={project}
                archived={archived}
                className="absolute end-2.5 top-2.5 bg-surface opacity-0 transition-[opacity,background-color] group-hover/item:opacity-100 focus-visible:opacity-100 data-open:opacity-100 pointer-coarse:opacity-100"
            />
        </li>
    );
}

/** Cards still loading, the size of the real ones. They go straight in the grid. */
export function ProjectCardSkeletons({ count }: { count: number }) {
    return Array.from({ length: count }, (_, index) => (
        <div
            key={index}
            aria-hidden="true"
            className="flex flex-col overflow-hidden rounded-panel border border-table-line"
        >
            <Skeleton className="h-36 rounded-none bg-brand/60" />
            <div className="flex flex-col gap-4 p-3.5">
                <div className="flex h-11.5 flex-col justify-between py-0.5">
                    <Skeleton className="h-5 w-3/5" />
                    <Skeleton className="w-2/5" />
                </div>
                <div className="flex h-7 flex-col justify-between">
                    <Skeleton className="h-3.5 w-1/3" />
                    <Skeleton className="h-1.5" />
                </div>
                <div className="flex h-9 items-center justify-between">
                    <Skeleton className="size-9 rounded-full" />
                    <Skeleton className="h-7 w-18 rounded-full" />
                </div>
            </div>
        </div>
    ));
}
