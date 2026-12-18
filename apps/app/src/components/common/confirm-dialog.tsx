import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
    AlertDialog,
    AlertDialogBackdrop,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
} from "@ouvrage/ui/alert-dialog";

/** Asks before something that can't be undone. */
export function ConfirmDialog({
    title,
    body,
    confirm,
    open,
    onOpenChange,
    onConfirm,
}: {
    title: string;
    body: ReactNode;
    /** The word on the button that does it. */
    confirm: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => void;
}) {
    const { t } = useTranslation();
    return (
        <AlertDialog
            open={open}
            onOpenChange={(next, details) => {
                onOpenChange(next);
                if (!next && details.returnValue === "confirm") onConfirm();
            }}
        >
            <AlertDialogBackdrop />
            <AlertDialogContent>
                <AlertDialogTitle>{title}</AlertDialogTitle>
                <AlertDialogDescription>{body}</AlertDialogDescription>
                <div className="mt-3 grid grid-cols-2 gap-3">
                    <AlertDialogClose value="cancel">{t("common.cancel")}</AlertDialogClose>
                    <AlertDialogClose value="confirm" variant="danger" data-agent-confirm={title}>
                        {confirm}
                    </AlertDialogClose>
                </div>
            </AlertDialogContent>
        </AlertDialog>
    );
}
