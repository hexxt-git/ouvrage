import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { SOURCE_PROJECTS_MAX, type ProjectTag } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from "@ouvrage/ui/dialog";
import { Icon } from "@ouvrage/ui/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@ouvrage/ui/popover";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { toast } from "@ouvrage/ui/toast";
import { LoadMore } from "@/components/common/load-more";
import { SearchInput } from "@/components/common/search-input";
import { TickRow } from "@/components/common/tick-row";
import { useProjects } from "@/components/projects/use-projects";
import { useSettled } from "@/libs/use-settled";
import { useTRPC, useTRPCClient } from "@/trpc";

const chipClass =
    "inline-flex h-7 max-w-full min-w-0 items-center gap-1.5 rounded-[6px] bg-ink/6 px-2 font-display text-[13px] font-medium text-ink-soft";

/** The projects something is tagged with. With `onPick` they are pressed; `max` folds the rest into "+2". */
export function ProjectTags({
    projects,
    max = Infinity,
    onPick,
    className,
}: {
    projects: ProjectTag[];
    max?: number;
    onPick?: (project: ProjectTag) => void;
    className?: string;
}) {
    const { t } = useTranslation();
    const rest = projects.slice(max);
    if (!projects.length) return null;
    return (
        <ul className={cn("flex min-w-0 flex-wrap gap-1.5", className)}>
            {projects.slice(0, max).map((project) => (
                <li key={project.id} className="flex max-w-full min-w-0">
                    {onPick ? (
                        <BaseButton
                            aria-label={t("knowledge.showProject", { project: project.name })}
                            onClick={() => onPick(project)}
                            className={cn(
                                chipClass,
                                "relative z-[1] transition-colors outline-none hover:bg-ink/10 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring",
                            )}
                        >
                            <span className="truncate">{project.name}</span>
                        </BaseButton>
                    ) : (
                        <span className={chipClass}>
                            <span className="truncate">{project.name}</span>
                        </span>
                    )}
                </li>
            ))}
            {rest.length > 0 && (
                <li className={cn(chipClass, "shrink-0 tabular-nums")}>
                    <span className="sr-only">{rest.map(({ name }) => name).join(", ")}</span>
                    <span aria-hidden="true">+{rest.length}</span>
                </li>
            )}
        </ul>
    );
}

/** Says that a list shows one project only, and shows everything again. */
export function ProjectFilter({ project, onClear }: { project: ProjectTag; onClear: () => void }) {
    const { t } = useTranslation();
    return (
        <BaseButton
            aria-label={t("knowledge.showAll")}
            onClick={onClear}
            className="inline-flex h-9.5 max-w-full items-center gap-2 rounded-control bg-graphite px-3 font-display text-sm font-semibold text-surface outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
            <span className="truncate">{project.name}</span>
            <Icon name="add" className="size-4 shrink-0 rotate-45" />
        </BaseButton>
    );
}

/** A search over the workspace's projects, each ticked or not. */
function ProjectChoices({
    chosen,
    onChange,
    className,
}: {
    chosen: ProjectTag[];
    onChange: (projects: ProjectTag[]) => void;
    /** Sizes the list. */
    className: string;
}) {
    const { t } = useTranslation();
    const [typed, setTyped] = useState("");
    const search = useSettled(typed, 200);
    const { projects, failed, hasMore, loadMore } = useProjects({ search });
    const full = chosen.length >= SOURCE_PROJECTS_MAX;
    return (
        <>
            {/* Enter would submit the form the list may be in. */}
            <div onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}>
                <SearchInput label={t("projects.search")} value={typed} onValueChange={setTyped} />
            </div>
            <ul
                aria-label={t("projects.title")}
                aria-busy={!projects && !failed}
                className={cn("relative flex flex-col overflow-y-auto", className)}
            >
                {projects?.map(({ id, name, client }) => {
                    const checked = chosen.some((project) => project.id === id);
                    return (
                        <TickRow
                            key={id}
                            name={name}
                            note={client}
                            checked={checked}
                            disabled={full && !checked}
                            onCheckedChange={(on) =>
                                onChange(
                                    on
                                        ? [...chosen, { id, name }]
                                        : chosen.filter((project) => project.id !== id),
                                )
                            }
                        />
                    );
                })}
                {hasMore && <LoadMore loaded={projects?.length ?? 0} onReach={loadMore} />}
                {!projects &&
                    !failed &&
                    ["w-44", "w-56", "w-40"].map((width) => (
                        <li key={width} className="flex min-h-11 items-center px-2">
                            <Skeleton className={width} />
                        </li>
                    ))}
                {(failed || projects?.length === 0) && (
                    <li className="px-2 py-3 font-display text-subtitle font-medium text-muted">
                        {t(failed ? "common.tryAgain" : "knowledge.noProject")}
                    </li>
                )}
            </ul>
        </>
    );
}

/**
 * The projects something is tagged with, each with a way to take it off, then a list to tick others in. `onChange`
 * runs once that list closes.
 */
export function ProjectTagger({
    projects,
    onChange,
    onPick,
}: {
    projects: ProjectTag[];
    onChange: (projects: ProjectTag[]) => void;
    onPick?: (project: ProjectTag) => void;
}) {
    const { t } = useTranslation();
    /** What is ticked while the list is open. */
    const [ticked, setTicked] = useState<ProjectTag[] | null>(null);
    const [row, setRow] = useState<HTMLDivElement | null>(null);
    const shown = ticked ?? projects;
    const close = () => {
        setTicked(null);
        if (ticked && idsOf(ticked).join() !== idsOf(projects).join()) onChange(ticked);
    };
    return (
        <div ref={setRow} className="flex min-w-0 flex-wrap gap-1.5">
            {shown.map((project) => (
                <span key={project.id} className={cn(chipClass, "h-8 gap-0.5 pe-1")}>
                    {onPick ? (
                        <BaseButton
                            aria-label={t("knowledge.showProject", { project: project.name })}
                            onClick={() => onPick(project)}
                            className="min-w-0 truncate rounded-[4px] outline-none hover:text-ink hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            {project.name}
                        </BaseButton>
                    ) : (
                        <span className="truncate">{project.name}</span>
                    )}
                    <BaseButton
                        aria-label={t("knowledge.untag", { project: project.name })}
                        onClick={() => {
                            setTicked(null);
                            onChange(shown.filter(({ id }) => id !== project.id));
                        }}
                        className="flex size-6 shrink-0 items-center justify-center rounded-[4px] text-muted transition-colors outline-none hover:bg-ink/10 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <Icon name="add" className="size-3.5 rotate-45" />
                    </BaseButton>
                </span>
            ))}
            <Popover open={ticked !== null} onOpenChange={(next) => (next ? setTicked(projects) : close())}>
                <PopoverTrigger className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] border border-edge px-2 font-display text-[13px] font-medium text-ink-soft transition-colors outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ring data-open:bg-hover data-open:text-ink">
                    <Icon name="add" className="size-3.5" />
                    {t("knowledge.tag")}
                </PopoverTrigger>
                <PopoverContent
                    aria-label={t("knowledge.tagTitle")}
                    // The trigger moves as chips come and go before it.
                    anchor={row}
                    align="start"
                    sideOffset={6}
                    className="w-72"
                >
                    <div className="flex flex-col gap-2">
                        <ProjectChoices chosen={shown} onChange={setTicked} className="max-h-60" />
                    </div>
                </PopoverContent>
            </Popover>
        </div>
    );
}

const idsOf = (projects: ProjectTag[]) => projects.map(({ id }) => id);

/** Tags a file or a note already in the knowledge base. `tags` are what was last asked for, until the server has it. */
function useTag(source: { id: string; projects: ProjectTag[] }, onSaved?: () => void) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const client = useTRPCClient();
    const queryClient = useQueryClient();
    const { mutate, isPending, variables } = useMutation({
        // One at a time, so that the last one asked for is the one kept.
        scope: { id: `tag:${source.id}` },
        mutationFn: (projects: ProjectTag[]) =>
            client.knowledge.tag.mutate({ id: source.id, projectIds: idsOf(projects) }),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: trpc.knowledge.pathKey() });
            onSaved?.();
        },
        onError: () => toast.error(t("common.tryAgain")),
    });
    return { tag: mutate, saving: isPending, tags: isPending ? variables : source.projects };
}

/** The tags of a file or a note, changed in place. */
export function SourceTags({
    source,
    onPick,
}: {
    source: { id: string; projects: ProjectTag[] };
    onPick: (project: ProjectTag) => void;
}) {
    const { tag, tags } = useTag(source);
    return <ProjectTagger projects={tags} onChange={(projects) => tag(projects)} onPick={onPick} />;
}

/** The same from a row's menu. Mount it when it opens: the tags of then start it. */
export function TagDialog({
    source,
    open,
    onOpenChange,
}: {
    source: { id: string; projects: ProjectTag[] };
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { t } = useTranslation();
    const [chosen, setChosen] = useState(source.projects);
    const { tag, saving } = useTag(source, () => onOpenChange(false));
    return (
        <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
            <DialogBackdrop />
            <DialogContent className="gap-5 text-start">
                <div className="flex flex-col gap-1.5">
                    <DialogTitle>{t("knowledge.tagTitle")}</DialogTitle>
                    <p className="font-display text-sm font-medium text-muted">{t("knowledge.tagBody")}</p>
                </div>
                <ProjectChoices chosen={chosen} onChange={setChosen} className="-mx-2 h-66" />
                <div className="grid grid-cols-2 gap-3">
                    <DialogClose className="h-12">{t("common.cancel")}</DialogClose>
                    <Button size="lg" disabled={saving} onClick={() => tag(chosen)}>
                        {t("common.save")}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
