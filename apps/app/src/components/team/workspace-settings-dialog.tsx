import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ORGANIZATION_NAME_MAX } from "@ouvrage/shared";
import {
    AlertDialog,
    AlertDialogBackdrop,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@ouvrage/ui/alert-dialog";
import { Button, buttonClass } from "@ouvrage/ui/button";
import {
    Dialog,
    DialogBackdrop,
    DialogClose,
    DialogContent,
    DialogTitle,
    DialogTrigger,
} from "@ouvrage/ui/dialog";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Input } from "@ouvrage/ui/input";
import { Switch } from "@ouvrage/ui/switch";

/** An admin renames or deletes the workspace, or makes it a demo; each action resolves to a message, or null on success. */
export function WorkspaceSettingsDialog({
    name,
    demo,
    onDemoChange,
    onRename,
    onDelete,
}: {
    name: string;
    demo: boolean;
    onDemoChange: (demo: boolean) => void;
    onRename: (name: string) => Promise<string | null>;
    onDelete: () => Promise<string | null>;
}) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    async function run(action: () => Promise<string | null>) {
        setPending(true);
        setError(null);
        const failure = await action();
        setPending(false);
        if (failure) setError(failure);
        else setOpen(false);
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const next = String(new FormData(event.currentTarget).get("name") ?? "").trim();
        void run(() => onRename(next));
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                setError(null);
            }}
        >
            <DialogTrigger className={buttonClass("outline", "lg", "max-md:order-last max-md:w-full")}>
                {t("team.settings")}
            </DialogTrigger>
            <DialogBackdrop />
            <DialogContent>
                <DialogTitle>{t("team.settings")}</DialogTitle>
                <form onSubmit={submit} className="flex flex-col gap-5">
                    <Field name="name" check={(value) => (value.trim() ? undefined : t("errors.blank"))}>
                        <FieldLabel>{t("team.rename")}</FieldLabel>
                        <Input
                            required
                            maxLength={ORGANIZATION_NAME_MAX}
                            defaultValue={name}
                            onValueChange={() => {
                                setError(null);
                            }}
                        />
                        <FieldError />
                    </Field>
                    {error && (
                        <p role="alert" className="font-display text-help font-medium text-danger">
                            {error}
                        </p>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                        <DialogClose className="h-12">{t("common.cancel")}</DialogClose>
                        <Button type="submit" size="lg" disabled={pending}>
                            {t("common.save")}
                        </Button>
                    </div>
                </form>
                <div className="flex items-center justify-between gap-6 border-t border-line-strong pt-5">
                    <div className="flex flex-col gap-0.5 font-display">
                        <span id="workspace-demo" className="text-label font-semibold text-ink">
                            {t("team.demo")}
                        </span>
                        <span className="text-sm font-medium text-muted">{t("team.demoBody")}</span>
                    </div>
                    <Switch aria-labelledby="workspace-demo" checked={demo} onCheckedChange={onDemoChange} />
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-line-strong pt-5 max-sm:flex-col max-sm:items-stretch">
                    <p className="font-display text-sm font-medium text-muted">{t("team.deleteBody")}</p>
                    <AlertDialog
                        onOpenChange={(next, details) => {
                            if (!next && details.returnValue === "confirm") void run(onDelete);
                        }}
                    >
                        <AlertDialogTrigger
                            className={buttonClass("ghost", "md", "shrink-0 text-danger hover:bg-danger/10")}
                        >
                            {t("team.delete")}
                        </AlertDialogTrigger>
                        <AlertDialogBackdrop />
                        <AlertDialogContent>
                            <AlertDialogTitle>{t("team.deleteTitle", { workspace: name })}</AlertDialogTitle>
                            <AlertDialogDescription>{t("team.deleteBody")}</AlertDialogDescription>
                            <div className="mt-3 grid grid-cols-2 gap-3">
                                <AlertDialogClose value="cancel">{t("common.cancel")}</AlertDialogClose>
                                <AlertDialogClose
                                    value="confirm"
                                    variant="danger"
                                    data-agent-confirm={t("team.deleteConfirm")}
                                >
                                    {t("team.deleteConfirm")}
                                </AlertDialogClose>
                            </div>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            </DialogContent>
        </Dialog>
    );
}
