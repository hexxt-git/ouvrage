import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Checkbox } from "@ui-sdk/react/checkbox";
import { SOURCE_PROJECTS_MAX, type ProjectTag } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from "@ouvrage/ui/dialog";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { toast } from "@ouvrage/ui/toast";
import { LoadMore } from "@/components/common/load-more";
import { SearchInput } from "@/components/common/search-input";
import { useProjects } from "@/components/projects/use-projects";
import { useSettled } from "@/libs/use-settled";
import { useTRPC } from "@/trpc";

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

/** Chooses the projects something is tagged with. Mount it when it opens: what was chosen before starts it. */
export function ProjectPicker({
    chosen: before,
    open,
    onOpenChange,
    saving = false,
    onSave,
}: {
    chosen: ProjectTag[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
    saving?: boolean;
    onSave: (projects: ProjectTag[]) => void;
}) {
    const { t } = useTranslation();
    const [chosen, setChosen] = useState(before);
    const [typed, setTyped] = useState("");
    const search = useSettled(typed, 200);
    const { projects, failed, hasMore, loadMore } = useProjects({ search });
    const full = chosen.length >= SOURCE_PROJECTS_MAX;
    return (
        <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
            <DialogBackdrop />
            <DialogContent className="gap-5 text-start">
                <div className="flex flex-col gap-1.5">
                    <DialogTitle>{t("knowledge.tagTitle")}</DialogTitle>
                    <p className="font-display text-sm font-medium text-muted">{t("knowledge.tagBody")}</p>
                </div>
                <SearchInput label={t("projects.search")} value={typed} onValueChange={setTyped} />
                <ul
                    aria-label={t("projects.title")}
                    aria-busy={!projects && !failed}
                    className="relative -mx-2 flex h-66 flex-col overflow-y-auto"
                >
                    {projects?.map(({ id, name, client }) => {
                        const checked = chosen.some((project) => project.id === id);
                        return (
                            <li key={id}>
                                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-2 py-1.5 transition-colors hover:bg-hover has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-inset">
                                    <Checkbox
                                        aria-label={name}
                                        checked={checked}
                                        disabled={full && !checked}
                                        onCheckedChange={(on) =>
                                            setChosen(
                                                on
                                                    ? [...chosen, { id, name }]
                                                    : chosen.filter((project) => project.id !== id),
                                            )
                                        }
                                        className="size-3.5 shrink-0 rounded-[3px] border-2 border-muted/50 bg-clip-padding outline-none transition-colors data-checked:bg-link"
                                    />
                                    <span className="flex min-w-0 flex-col font-display leading-5">
                                        <span className="truncate text-[15px] font-semibold text-ink">
                                            {name}
                                        </span>
                                        {client && (
                                            <span className="truncate text-[13px] font-medium text-muted">
                                                {client}
                                            </span>
                                        )}
                                    </span>
                                </label>
                            </li>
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
                <div className="grid grid-cols-2 gap-3">
                    <DialogClose className="h-12">{t("common.cancel")}</DialogClose>
                    <Button size="lg" disabled={saving} onClick={() => onSave(chosen)}>
                        {t("common.save")}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

/** The picker for a file or a note already in the knowledge base. */
export function TagDialog({
    source: { id, projects },
    open,
    onOpenChange,
}: {
    source: { id: string; projects: ProjectTag[] };
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const tag = useMutation(
        trpc.knowledge.tag.mutationOptions({
            onSuccess: async () => {
                await queryClient.invalidateQueries({ queryKey: trpc.knowledge.pathKey() });
                onOpenChange(false);
            },
            onError: () => toast.error(t("common.tryAgain")),
        }),
    );
    return (
        <ProjectPicker
            chosen={projects}
            open={open}
            onOpenChange={onOpenChange}
            saving={tag.isPending}
            onSave={(chosen) => tag.mutate({ id, projectIds: chosen.map((project) => project.id) })}
        />
    );
}
