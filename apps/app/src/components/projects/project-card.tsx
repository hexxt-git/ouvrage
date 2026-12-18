import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Project } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { AvatarStack } from "@ouvrage/ui/table";
import papers from "@/assets/papers.avif";
import { ProjectBadge, ProjectProgress } from "./project-status";

/** Ways to lay the sheets on a cover. */
const POSES = [
    "right-0 -top-3 size-72 rotate-18",
    "right-2 -top-4 size-72 -scale-x-100 -rotate-18",
    "-right-4 -top-5 size-80 rotate-22",
    "right-6 -top-3 size-72 rotate-15",
    "-right-2 -top-4 size-80 -scale-x-100 -rotate-22",
] as const;

/** A project as a cover over its name, how many of its documents are approved, and its people. Covers next to each other differ by `index`. */
export function ProjectCard({ project, index }: { project: Project; index: number }) {
    const { t } = useTranslation();
    const { id, name, client, people } = project;
    return (
        <li className="flex min-w-0">
            <Link
                to="/projects/$id"
                params={{ id }}
                className="group flex min-w-0 flex-1 flex-col overflow-hidden rounded-panel border border-table-line font-display transition-colors outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-ring"
            >
                <div aria-hidden="true" className="relative h-36 shrink-0 overflow-hidden bg-brand">
                    <span className="absolute top-[30%] left-0 h-[26%] w-[38%] bg-graphite/7" />
                    <span className="absolute top-0 left-[38%] h-[30%] w-[30%] bg-graphite/7" />
                    <span className="absolute top-[56%] left-[22%] h-[22%] w-[46%] bg-graphite/7" />
                    <img
                        src={papers}
                        alt=""
                        width={1024}
                        height={1024}
                        decoding="async"
                        className={cn(
                            "absolute max-w-none transition-[translate] duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-3 motion-reduce:transition-none",
                            POSES[index % POSES.length],
                        )}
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
                        <ProjectBadge project={project} />
                    </div>
                </div>
            </Link>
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
