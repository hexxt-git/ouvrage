import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { SOURCE_TITLE_MAX } from "@ouvrage/shared";
import {
    AlertDialog,
    AlertDialogBackdrop,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
} from "@ouvrage/ui/alert-dialog";
import { Button, buttonClass } from "@ouvrage/ui/button";
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from "@ouvrage/ui/dialog";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Icon } from "@ouvrage/ui/icon";
import { Input } from "@ouvrage/ui/input";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ouvrage/ui/menu";
import { toast } from "@ouvrage/ui/toast";
import { FormError } from "@/components/common/form-error";
import { localeOf } from "@/i18n";
import { useTRPC } from "@/trpc";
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
            {asked === "rename" && <RenameDialog source={source} open={open} onOpenChange={setOpen} />}
            {asked === "tag" && open && <TagDialog source={source} open onOpenChange={setOpen} />}
            {asked === "remove" && (
                <RemoveDialog source={source} open={open} onOpenChange={setOpen} onRemoved={onRemoved} />
            )}
        </>
    );
}

type DialogProps = { source: ListedSource; open: boolean; onOpenChange: (open: boolean) => void };

function RenameDialog({ source: { id, title }, open, onOpenChange }: DialogProps) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const rename = useMutation(
        trpc.knowledge.update.mutationOptions({
            onSuccess: async () => {
                await queryClient.invalidateQueries({ queryKey: trpc.knowledge.pathKey() });
                onOpenChange(false);
            },
        }),
    );
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        rename.mutate({ id, title: String(new FormData(event.currentTarget).get("title")).trim() });
    }
    return (
        <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
            <DialogBackdrop />
            <DialogContent>
                <DialogTitle>{t("knowledge.renameTitle")}</DialogTitle>
                <form onSubmit={submit} className="flex flex-col gap-5">
                    <Field name="title" check={(value) => (value.trim() ? undefined : t("errors.blank"))}>
                        <FieldLabel>{t("knowledge.name")}</FieldLabel>
                        <Input
                            required
                            maxLength={SOURCE_TITLE_MAX}
                            defaultValue={title}
                            onValueChange={() => rename.reset()}
                        />
                        <FieldError />
                    </Field>
                    <FormError error={rename.error} />
                    <div className="grid grid-cols-2 gap-3">
                        <DialogClose className="h-12">{t("common.cancel")}</DialogClose>
                        <Button type="submit" size="lg" disabled={rename.isPending}>
                            {t("common.save")}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function RemoveDialog({
    source: { id, title, file },
    open,
    onOpenChange,
    onRemoved,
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
        <AlertDialog
            open={open}
            onOpenChange={(next, details) => {
                onOpenChange(next);
                if (!next && details.returnValue === "confirm") remove.mutate({ id });
            }}
        >
            <AlertDialogBackdrop />
            <AlertDialogContent>
                <AlertDialogTitle>{t("knowledge.removeTitle", { title })}</AlertDialogTitle>
                <AlertDialogDescription>
                    {t(file ? "knowledge.removeFileBody" : "knowledge.removeNoteBody")}
                </AlertDialogDescription>
                <div className="mt-3 grid grid-cols-2 gap-3">
                    <AlertDialogClose value="cancel">{t("common.cancel")}</AlertDialogClose>
                    <AlertDialogClose
                        value="confirm"
                        variant="danger"
                        data-agent-confirm={t("knowledge.removeTitle", { title })}
                    >
                        {t("knowledge.removeConfirm")}
                    </AlertDialogClose>
                </div>
            </AlertDialogContent>
        </AlertDialog>
    );
}
