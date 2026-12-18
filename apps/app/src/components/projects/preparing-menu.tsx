import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { OpenInterview } from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ouvrage/ui/menu";
import { toast } from "@ouvrage/ui/toast";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { useTRPC } from "@/trpc";

/** Deletes a document that is still being prepared. */
export function PreparingMenu({
    projectId,
    interview,
    className,
}: {
    projectId: string;
    interview: Pick<OpenInterview, "id" | "title">;
    className?: string;
}) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [asking, setAsking] = useState(false);
    const title = interview.title ?? t("projects.newDocument");
    const which = { projectId, interviewId: interview.id };
    const discard = useMutation(
        trpc.interviews.discard.mutationOptions({
            onSuccess: async () => {
                toast.success(t("projects.document.removed", { title }));
                await Promise.all(
                    [trpc.projects, trpc.interviews].map((part) =>
                        queryClient.invalidateQueries({ queryKey: part.pathKey() }),
                    ),
                );
            },
            onError: () => toast.error(t("common.tryAgain")),
        }),
    );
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
                <MenuContent align="end" sideOffset={4}>
                    <MenuItem value="remove" destructive onSelect={() => setAsking(true)}>
                        <Icon name="trash" />
                        {t("projects.document.remove")}
                    </MenuItem>
                </MenuContent>
            </Menu>
            <ConfirmDialog
                title={t("projects.document.removeTitle", { title })}
                body={t("interview.restart.body")}
                confirm={t("projects.document.removeConfirm")}
                open={asking}
                onOpenChange={setAsking}
                onConfirm={() => discard.mutate(which)}
            />
        </>
    );
}
