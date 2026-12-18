import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { DocumentSummary } from "@ouvrage/shared";
import {
    AlertDialog,
    AlertDialogBackdrop,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@ouvrage/ui/alert-dialog";
import { buttonClass } from "@ouvrage/ui/button";
import { useTRPC } from "@/trpc";

export function DocumentList() {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const { data: documents } = useSuspenseQuery(trpc.documents.list.queryOptions());

    if (!documents.length) {
        return (
            <p className="rounded-card border border-dashed border-line p-8 text-center text-muted">
                {t("documents.empty")}
            </p>
        );
    }
    return (
        <ul className="flex flex-col divide-y divide-line rounded-card border border-line bg-surface">
            {documents.map((document) => (
                <DocumentRow key={document.id} document={document} />
            ))}
        </ul>
    );
}

export function DocumentRow({ document }: { document: DocumentSummary }) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const remove = useMutation(
        trpc.documents.remove.mutationOptions({
            onSettled: () => queryClient.invalidateQueries({ queryKey: trpc.documents.list.queryKey() }),
        }),
    );

    return (
        <li className="flex items-center gap-4 px-4 py-3">
            <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{document.title}</span>
                <span className="text-xs text-muted">
                    {t(`documents.kinds.${document.kind}`)} ·{" "}
                    {new Intl.DateTimeFormat(i18n.resolvedLanguage, {
                        dateStyle: "medium",
                        timeStyle: "short",
                    }).format(document.updatedAt)}
                </span>
            </div>
            <AlertDialog
                onOpenChange={(open, details) => {
                    if (!open && details.returnValue === "confirm") remove.mutate({ id: document.id });
                }}
            >
                <AlertDialogTrigger className={buttonClass("ghost", "text-danger")}>
                    {t("documents.delete", { title: document.title })}
                </AlertDialogTrigger>
                <AlertDialogBackdrop />
                <AlertDialogContent>
                    <AlertDialogTitle>
                        {t("documents.deleteQuestion", { title: document.title })}
                    </AlertDialogTitle>
                    <AlertDialogDescription>{t("documents.deleteExplain")}</AlertDialogDescription>
                    <div className="flex justify-end gap-2">
                        <AlertDialogClose>{t("documents.cancel")}</AlertDialogClose>
                        <AlertDialogClose
                            value="confirm"
                            variant="danger"
                            data-agent-confirm={`Deletes the document “${document.title}”`}
                        >
                            {t("documents.deleteConfirm")}
                        </AlertDialogClose>
                    </div>
                </AlertDialogContent>
            </AlertDialog>
        </li>
    );
}
