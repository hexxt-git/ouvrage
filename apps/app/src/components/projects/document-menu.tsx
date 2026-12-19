import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { DOCUMENT_TITLE_MAX, type ProjectDocument } from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ouvrage/ui/menu";
import { toast } from "@ouvrage/ui/toast";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { RenameDialog } from "@/components/common/rename-dialog";
import { useTRPC, useTRPCClient } from "@/trpc";

/** Renames or deletes a document; nothing when the reader can do neither. */
export function DocumentMenu({
    document: { id, title, status },
    canRemove,
    onRemoved,
    locked = false,
    className,
    children,
}: {
    document: Pick<ProjectDocument, "id" | "title" | "status">;
    canRemove: boolean;
    /** Runs before anything is asked for again: leave a page about the document here. */
    onRemoved?: () => Promise<unknown>;
    /** It can be neither renamed nor deleted. */
    locked?: boolean;
    className?: string;
    /** Items that come first. */
    children?: ReactNode;
}) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const client = useTRPCClient();
    const queryClient = useQueryClient();
    /** Stays while its dialog closes. */
    const [asked, setAsked] = useState<"rename" | "remove" | null>(null);
    const [open, setOpen] = useState(false);
    const refresh = () =>
        Promise.all(
            [trpc.projects, trpc.overview, trpc.documents].map((part) =>
                queryClient.invalidateQueries({ queryKey: part.pathKey() }),
            ),
        );
    const remove = useMutation(
        trpc.documents.remove.mutationOptions({
            onSuccess: async () => {
                await onRemoved?.();
                toast.success(t("projects.document.removed", { title }));
                queryClient.removeQueries({ queryKey: trpc.documents.get.queryKey({ id }) });
                await refresh();
            },
            onError: () => toast.error(t("common.tryAgain")),
        }),
    );
    const ask = (what: "rename" | "remove") => {
        setAsked(what);
        setOpen(true);
    };
    const canRename = status !== "approved" && !locked;
    const removable = canRemove && !locked;
    if (!canRename && !removable && !children) return null;
    return (
        <>
            <Menu>
                <MenuTrigger
                    aria-label={t("projects.actions", { name: title })}
                    className={buttonClass(
                        "ghost",
                        "md",
                        cn("size-9.5 shrink-0 px-0 data-open:bg-hover", className),
                    )}
                >
                    <Icon name="more" className="text-ink-soft" />
                </MenuTrigger>
                <MenuContent align="end">
                    {children}
                    {children && (canRename || removable) && <MenuSeparator />}
                    {canRename && (
                        <MenuItem value="rename" onSelect={() => ask("rename")}>
                            <Icon name="pencil" />
                            {t("projects.document.rename")}
                        </MenuItem>
                    )}
                    {canRename && removable && <MenuSeparator />}
                    {removable && (
                        <MenuItem value="remove" destructive onSelect={() => ask("remove")}>
                            <Icon name="trash" />
                            {t("projects.document.remove")}
                        </MenuItem>
                    )}
                </MenuContent>
            </Menu>
            {asked === "rename" && (
                <RenameDialog
                    title={t("projects.document.renameTitle")}
                    label={t("projects.document.name")}
                    value={title}
                    maxLength={DOCUMENT_TITLE_MAX}
                    open={open}
                    onOpenChange={setOpen}
                    onRename={async (next) => {
                        await client.documents.rename.mutate({ id, title: next });
                        await refresh();
                    }}
                />
            )}
            {asked === "remove" && (
                <ConfirmDialog
                    title={t("projects.document.removeTitle", { title })}
                    body={t("projects.document.removeBody")}
                    confirm={t("projects.document.removeConfirm")}
                    open={open}
                    onOpenChange={setOpen}
                    onConfirm={() => remove.mutate({ id })}
                />
            )}
        </>
    );
}
