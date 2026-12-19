import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { PROJECT_NAME_MAX, type Project, type ProjectDetails } from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ouvrage/ui/menu";
import { toast } from "@ouvrage/ui/toast";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { RenameDialog } from "@/components/common/rename-dialog";
import { useTRPC, useTRPCClient } from "@/trpc";
import { useProjectUpdate } from "./use-project-update";

type Named = Pick<Project, "id" | "name">;

/** Puts a project away or brings it back. Putting one away can be undone from what says so. */
export function useArchive() {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const client = useTRPCClient();
    const queryClient = useQueryClient();
    const { mutate, isPending } = useMutation({
        mutationFn: ({ id, archived }: Named & { archived: boolean }) =>
            client.projects.archive.mutate({ id, archived }),
        onSuccess: async (_, { archived, ...project }): Promise<void> => {
            toast.success(t(archived ? "projects.archive.done" : "projects.archive.restored", project), {
                action: archived
                    ? {
                          label: t("common.undo"),
                          onAction: () => mutate({ ...project, archived: false }),
                      }
                    : undefined,
            });
            await Promise.all(
                [trpc.projects, trpc.overview, trpc.documents].map((part) =>
                    queryClient.invalidateQueries({ queryKey: part.pathKey() }),
                ),
            );
        },
        onError: () => toast.error(t("common.tryAgain")),
    });
    return {
        archive: ({ id, name }: Named, archived = true) => mutate({ id, name, archived }),
        pending: isPending,
    };
}

/** What can be done with a project as a whole. `details` are there on its own page, and let it be renamed or deleted. */
export function ProjectMenu({
    project,
    details,
    archived,
    className,
}: {
    project: Named;
    details?: ProjectDetails;
    archived: boolean;
    className?: string;
}) {
    const { t } = useTranslation();
    const { archive } = useArchive();
    /** Stays while its dialog closes. */
    const [asked, setAsked] = useState<"rename" | "remove" | null>(null);
    const [open, setOpen] = useState(false);
    const ask = (what: "rename" | "remove") => {
        setAsked(what);
        setOpen(true);
    };
    return (
        <>
            <Menu>
                <MenuTrigger
                    aria-label={t("projects.actions", { name: project.name })}
                    className={buttonClass(
                        "ghost",
                        "md",
                        cn("size-9.5 shrink-0 px-0 data-open:bg-hover", className),
                    )}
                >
                    <Icon name="more" className="text-ink-soft" />
                </MenuTrigger>
                <MenuContent align="end">
                    {details && !archived && (
                        <MenuItem value="rename" onSelect={() => ask("rename")}>
                            <Icon name="pencil" />
                            {t("projects.rename.open")}
                        </MenuItem>
                    )}
                    <MenuItem value="archive" onSelect={() => archive(project, !archived)}>
                        <Icon name={archived ? "unarchive" : "archive"} />
                        {t(archived ? "projects.archive.restore" : "projects.archive.open")}
                    </MenuItem>
                    {details?.canRemove && (
                        <>
                            <MenuSeparator />
                            <MenuItem value="remove" destructive onSelect={() => ask("remove")}>
                                <Icon name="trash" />
                                {t("projects.remove.open")}
                            </MenuItem>
                        </>
                    )}
                </MenuContent>
            </Menu>
            {details && asked === "rename" && (
                <ProjectRename project={details} open={open} onOpenChange={setOpen} />
            )}
            {details && asked === "remove" && (
                <ProjectRemove project={details} open={open} onOpenChange={setOpen} />
            )}
        </>
    );
}

function ProjectRename({
    project,
    ...props
}: {
    project: ProjectDetails;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { t } = useTranslation();
    const { mutateAsync } = useProjectUpdate(project);
    return (
        <RenameDialog
            {...props}
            title={t("projects.rename.title")}
            label={t("projects.name")}
            value={project.name}
            maxLength={PROJECT_NAME_MAX}
            onRename={(name) => mutateAsync({ name })}
        />
    );
}

function ProjectRemove({
    project: { id, name, documents },
    ...props
}: {
    project: ProjectDetails;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const remove = useMutation(
        trpc.projects.remove.mutationOptions({
            onSuccess: async () => {
                // First, or the page would ask for a project that is gone.
                await navigate({ to: "/projects", replace: true });
                toast.success(t("projects.remove.done", { name }));
                queryClient.removeQueries({ queryKey: trpc.projects.get.queryKey({ id }) });
                await Promise.all(
                    [trpc.projects, trpc.overview, trpc.documents, trpc.knowledge].map((part) =>
                        queryClient.invalidateQueries({ queryKey: part.pathKey() }),
                    ),
                );
            },
            onError: () => toast.error(t("common.tryAgain")),
        }),
    );
    return (
        <ConfirmDialog
            {...props}
            title={t("projects.remove.title", { name })}
            body={t(documents.length ? "projects.remove.body" : "projects.remove.bodyEmpty", {
                count: documents.length,
            })}
            confirm={t("projects.remove.confirm")}
            onConfirm={() => remove.mutate({ id })}
        />
    );
}
