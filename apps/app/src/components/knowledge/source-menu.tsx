import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { SOURCE_TITLE_MAX } from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import { Icon } from "@ouvrage/ui/icon";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ouvrage/ui/menu";
import { toast } from "@ouvrage/ui/toast";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { RenameDialog } from "@/components/common/rename-dialog";
import { localeOf } from "@/i18n";
import { useTRPC, useTRPCClient } from "@/trpc";
import { TagDialog } from "./project-tags";
import type { ListedSource } from "./source-parts";

/** Has a file read that isn't, and says when that can't be asked. */
export function useReadAgain() {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const locale = localeOf(i18n.resolvedLanguage);
    const { mutate, isPending } = useMutation(
        trpc.knowledge.readAgain.mutationOptions({
            onSuccess: () => queryClient.invalidateQueries({ queryKey: trpc.knowledge.pathKey() }),
            onError: () => toast.error(t("common.tryAgain")),
        }),
    );
    return { readAgain: (id: string) => mutate({ id, locale }), pending: isPending };
}

/** What can be done with a file or a note; nothing when the caller may do nothing. */
export function SourceMenu({ source, onRemoved }: { source: ListedSource; onRemoved?: () => void }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { readAgain } = useReadAgain();
    /** Stays while its dialog closes. */
    const [asked, setAsked] = useState<"rename" | "tag" | "remove" | null>(null);
    const [open, setOpen] = useState(false);
    const { id, title, file, canChange, canRead, canTag } = source;
    if (!canChange && !canRead && !canTag) return null;
    const ask = (what: "rename" | "tag" | "remove") => {
        setAsked(what);
        setOpen(true);
    };
    return (
        <>
            <Menu>
                <MenuTrigger
                    aria-label={t("knowledge.actions", { title })}
                    className={buttonClass(
                        "ghost",
                        "md",
                        "relative z-[1] size-9.5 px-0 hover:bg-ink/6 data-open:bg-ink/6",
                    )}
                >
                    <Icon name="more" className="text-ink-soft" />
                </MenuTrigger>
                <MenuContent align="end" sideOffset={4}>
                    {canRead && (
                        <MenuItem value="read" onSelect={() => readAgain(id)}>
                            {t("knowledge.readAgain")}
                        </MenuItem>
                    )}
                    {canChange &&
                        (file ? (
                            <MenuItem value="rename" onSelect={() => ask("rename")}>
                                {t("knowledge.rename")}
                            </MenuItem>
                        ) : (
                            <MenuItem
                                value="edit"
                                onSelect={() =>
                                    void navigate({
                                        to: "/knowledge/company/$id",
                                        params: { id },
                                        search: { edit: true },
                                    })
                                }
                            >
                                {t("knowledge.edit")}
                            </MenuItem>
                        ))}
                    {canTag && (
                        <MenuItem value="tag" onSelect={() => ask("tag")}>
                            {t("knowledge.tag")}
                        </MenuItem>
                    )}
                    {canChange && (
                        <>
                            <MenuSeparator />
                            <MenuItem value="remove" destructive onSelect={() => ask("remove")}>
                                {t("knowledge.remove")}
                            </MenuItem>
                        </>
                    )}
                </MenuContent>
            </Menu>
            {asked === "rename" && <Rename source={source} open={open} onOpenChange={setOpen} />}
            {asked === "tag" && open && <TagDialog source={source} open onOpenChange={setOpen} />}
            {asked === "remove" && (
                <Remove source={source} open={open} onOpenChange={setOpen} onRemoved={onRemoved} />
            )}
        </>
    );
}

type DialogProps = { source: ListedSource; open: boolean; onOpenChange: (open: boolean) => void };

function Rename({ source: { id, title }, ...props }: DialogProps) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const client = useTRPCClient();
    const queryClient = useQueryClient();
    return (
        <RenameDialog
            {...props}
            title={t("knowledge.renameTitle")}
            label={t("knowledge.name")}
            value={title}
            maxLength={SOURCE_TITLE_MAX}
            onRename={async (next) => {
                await client.knowledge.update.mutate({ id, title: next });
                await queryClient.invalidateQueries({ queryKey: trpc.knowledge.pathKey() });
            }}
        />
    );
}

function Remove({
    source: { id, title, file },
    onRemoved,
    ...props
}: DialogProps & { onRemoved?: () => void }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const remove = useMutation(
        trpc.knowledge.remove.mutationOptions({
            onSuccess: async () => {
                toast.success(t("knowledge.removed", { title }));
                onRemoved?.();
                await queryClient.invalidateQueries({ queryKey: trpc.knowledge.pathKey() });
            },
            onError: () => toast.error(t("common.tryAgain")),
        }),
    );
    return (
        <ConfirmDialog
            {...props}
            title={t("knowledge.removeTitle", { title })}
            body={t(file ? "knowledge.removeFileBody" : "knowledge.removeNoteBody")}
            confirm={t("knowledge.removeConfirm")}
            onConfirm={() => remove.mutate({ id })}
        />
    );
}
