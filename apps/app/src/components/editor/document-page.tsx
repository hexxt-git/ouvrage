import { useEffect, useEffectEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { DocumentDetails } from "@ouvrage/shared";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { toast } from "@ouvrage/ui/toast";
import { Loading } from "@/components/common/loading";
import { BreadcrumbBar } from "@/components/shell/breadcrumb-bar";
import { useTRPC } from "@/trpc";
import { DocumentHeader } from "./document-header";
import { CURRENT, type DocumentView } from "./document-view";
import { DocumentWorkspace } from "./document-workspace";
import { History } from "./history";
import { stepIssue, useReview } from "./review";
import { showPassage } from "./show-passage";
import { showText } from "./show-text";
import { useDesk } from "./use-desk";
import { useExport } from "./use-document";

type PageProps = { view: DocumentView; onViewChange: (view: DocumentView) => void };

/** One document, open for writing, or the history of its versions. */
export function DocumentPage({ id, ...props }: { id: string } & PageProps) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const { data: document, isError } = useQuery(trpc.documents.get.queryOptions({ id }));
    if (document) return <OpenDocument key={document.id} document={document} {...props} />;
    return (
        <>
            <BreadcrumbBar to="/projects" parent={t("projects.title")}>
                {isError ? (
                    <h1 className="truncate">{t("editor.notFound")}</h1>
                ) : (
                    <Skeleton className="w-64" />
                )}
            </BreadcrumbBar>
            {!isError && <DocumentSkeleton />}
        </>
    );
}

function OpenDocument({ document, view, onViewChange }: { document: DocumentDetails } & PageProps) {
    const { t } = useTranslation();
    const desk = useDesk(document);
    const { editor, editable, restore, saving, status } = desk;
    const { open } = useReview(editor);
    const { exporting, exportAs } = useExport(document.id, saving);
    const { version, section = "", passage } = view;
    const arrive = useEffectEvent((quote: string) => {
        if (!showPassage(editor, { section, quote })) toast.error(t("compared.gone"));
        onViewChange({});
    });
    useEffect(() => {
        if (!passage || version) return;
        // The page has no height to scroll through before it is laid out.
        const frame = requestAnimationFrame(() => arrive(passage));
        return () => cancelAnimationFrame(frame);
    }, [passage, version]);
    const restorable = editable && document.versions.some(({ id }) => id === version);

    function restoreVersion(versionId: string) {
        restore.mutate(
            { id: document.id, versionId },
            {
                onSuccess: ({ markdown }) => {
                    showText(editor, markdown);
                    onViewChange({});
                    toast.success(t("editor.history.restored"));
                },
            },
        );
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <DocumentHeader
                document={document}
                saving={saving.state}
                openIssues={open.length}
                busy={status.isPending || restore.isPending}
                exporting={exporting}
                onExport={(format) =>
                    exportAs({ format, versionId: version === CURRENT ? undefined : version })
                }
                onStatus={(next) => status.mutate({ id: document.id, status: next })}
                onHistory={() => void saving.flush().then(() => onViewChange({ version: CURRENT }))}
                onReview={() => stepIssue(editor, 1)}
                history={
                    version
                        ? {
                              onClose: () => onViewChange({}),
                              onRestore: restorable ? () => restoreVersion(version) : undefined,
                          }
                        : null
                }
            />
            {version ? (
                <History
                    document={document}
                    selected={version}
                    onSelect={(id) => onViewChange({ version: id })}
                />
            ) : (
                <div className="-mx-7 -mb-7 flex min-h-0 flex-1 flex-col">
                    <DocumentWorkspace desk={desk} />
                </div>
            )}
        </div>
    );
}

function DocumentSkeleton() {
    return (
        <Loading className="mx-auto flex min-h-0 w-full max-w-180 flex-1 flex-col gap-3.5 overflow-hidden pt-5">
            <Skeleton className="mb-6 h-9 w-4/5" />
            {[0, 1, 2].map((section) => (
                <div key={section} className="mb-6 flex flex-col gap-3.5">
                    <Skeleton className="h-6 w-2/5" />
                    <Skeleton />
                    <Skeleton className="w-11/12" />
                    <Skeleton className="w-3/5" />
                </div>
            ))}
        </Loading>
    );
}
