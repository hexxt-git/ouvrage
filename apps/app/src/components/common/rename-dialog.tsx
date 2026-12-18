import type { FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@ouvrage/ui/button";
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from "@ouvrage/ui/dialog";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Input } from "@ouvrage/ui/input";
import { FormError } from "./form-error";

/** Changes the one name something has. It closes once `onRename` is through. */
export function RenameDialog({
    title,
    label,
    value,
    maxLength,
    open,
    onOpenChange,
    onRename,
}: {
    title: string;
    label: string;
    value: string;
    maxLength: number;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onRename: (value: string) => Promise<unknown>;
}) {
    const { t } = useTranslation();
    const rename = useMutation({ mutationFn: onRename, onSuccess: () => onOpenChange(false) });
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        rename.mutate(String(new FormData(event.currentTarget).get("title")).trim());
    }
    return (
        <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
            <DialogBackdrop />
            <DialogContent className="text-start">
                <DialogTitle>{title}</DialogTitle>
                <form onSubmit={submit} className="flex flex-col gap-5">
                    <Field name="title" check={(next) => (next.trim() ? undefined : t("errors.blank"))}>
                        <FieldLabel>{label}</FieldLabel>
                        <Input
                            required
                            maxLength={maxLength}
                            defaultValue={value}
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
