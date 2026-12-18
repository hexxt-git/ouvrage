import { useState } from "react";
import { useTranslation } from "react-i18next";
import { INVITATION_DAYS } from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import {
    Dialog,
    DialogBackdrop,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogTitle,
    DialogTrigger,
} from "@ouvrage/ui/dialog";
import { Icon } from "@ouvrage/ui/icon";
import { InviteForm } from "./invite-form";

/** The Team page's "Invite members" button and the form it opens, which closes once everyone listed is invited. */
export function InviteDialog({ onSent }: { onSent?: () => void }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    return (
        <Dialog open={open} onOpenChange={(next) => setOpen(next)}>
            <DialogTrigger className={buttonClass("primary", "lg")}>
                <Icon name="add" />
                {t("team.invite")}
            </DialogTrigger>
            <DialogBackdrop />
            <DialogContent className="w-[min(42rem,calc(100vw-2rem))]">
                <div className="flex flex-col gap-2">
                    <DialogTitle>{t("inviteDialog.title")}</DialogTitle>
                    <DialogDescription>
                        {t("inviteDialog.lede", { count: INVITATION_DAYS })}
                    </DialogDescription>
                </div>
                <InviteForm
                    onSent={onSent}
                    onDone={() => setOpen(false)}
                    actions={<DialogClose className="h-12">{t("common.cancel")}</DialogClose>}
                />
            </DialogContent>
        </Dialog>
    );
}
