import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { PROJECT_BRIEF_MAX, PROJECT_NAME_MAX, type ProjectDetails } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from "@ouvrage/ui/dialog";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Input } from "@ouvrage/ui/input";
import { toast } from "@ouvrage/ui/toast";
import { FormError } from "@/components/common/form-error";
import { RichText } from "@/components/common/rich-text/rich-text";
import { useTRPC } from "@/trpc";

/** A project's name, whom it is for and what it is about. Mount it when it opens: what there is then starts it. */
export function ProjectEdit({
    project: { id, ...project },
    open,
    onOpenChange,
}: {
    project: Pick<ProjectDetails, "id" | "name" | "client" | "brief">;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [{ name, client, brief }, setDetails] = useState(project);
    const save = useMutation(
        trpc.projects.update.mutationOptions({
            onSuccess: async () => {
                await Promise.all(
                    [trpc.projects, trpc.overview, trpc.documents].map((part) =>
                        queryClient.invalidateQueries({ queryKey: part.pathKey() }),
                    ),
                );
                toast.success(t("projects.edit.saved"));
                onOpenChange(false);
            },
        }),
    );
    const set = (patch: Partial<typeof project>) => {
        save.reset();
        setDetails((last) => ({ ...last, ...patch }));
    };
    function submit(event: FormEvent) {
        event.preventDefault();
        save.mutate({ id, name, client, brief });
    }
    return (
        <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
            <DialogBackdrop />
            <DialogContent className="w-[min(38rem,calc(100vw-2rem))]">
                <DialogTitle>{t("projects.edit.title")}</DialogTitle>
                <form onSubmit={submit} className="flex flex-col gap-5">
                    <div className="grid gap-5 sm:grid-cols-2 sm:gap-3">
                        <Field name="name" check={(value) => (value.trim() ? undefined : t("errors.blank"))}>
                            <FieldLabel>{t("projects.name")}</FieldLabel>
                            <Input
                                required
                                maxLength={PROJECT_NAME_MAX}
                                value={name}
                                onValueChange={(name) => set({ name })}
                            />
                            <FieldError />
                        </Field>
                        <Field name="client">
                            <FieldLabel>{t("projects.client")}</FieldLabel>
                            <Input
                                maxLength={PROJECT_NAME_MAX}
                                value={client}
                                onValueChange={(client) => set({ client })}
                            />
                        </Field>
                    </div>
                    <div className="flex flex-col gap-2">
                        <span id="edit-brief" className="font-display text-label font-semibold text-ink">
                            {t("projects.brief")}
                        </span>
                        <RichText
                            labelledBy="edit-brief"
                            maxLength={PROJECT_BRIEF_MAX}
                            placeholder={t("projects.briefPlaceholder")}
                            value={brief}
                            onValueChange={(brief) => set({ brief })}
                            className="h-44"
                        />
                        <p className="font-display text-help font-medium text-muted">
                            {t("projects.edit.briefHint")}
                        </p>
                    </div>
                    <FormError error={save.error} />
                    <div className="grid grid-cols-2 gap-3">
                        <DialogClose className="h-12">{t("common.cancel")}</DialogClose>
                        <Button type="submit" size="lg" disabled={save.isPending}>
                            {t("common.save")}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
