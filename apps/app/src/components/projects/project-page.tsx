import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { ProjectDocument } from "@ouvrage/shared";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { AvatarStack } from "@ouvrage/ui/table";
import { Card, CardEmpty, CardList, CardListSkeleton } from "@/components/common/card";
import { Loading } from "@/components/common/loading";
import { PageHeader, PageHeaderSkeleton } from "@/components/shell/page-header";
import { useTRPC } from "@/trpc";
import { KIND_ICONS } from "./kind-icons";
import { DocumentBadge, ProjectBadge, ProjectProgress } from "./project-status";

/** One project and the documents it is made of. They open nowhere yet. */
export function ProjectPage({ id }: { id: string }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const { data: project, isError } = useQuery(trpc.projects.get.queryOptions({ id }));
    if (isError) return <PageHeader title={t("projects.notFound")} />;
    if (!project) return <ProjectPageSkeleton />;
    return (
        <>
            <PageHeader
                title={project.name}
                subtitle={project.client || undefined}
                actions={
                    <>
                        <ProjectBadge project={project} />
                        <AvatarStack people={project.people} />
                    </>
                }
            />
            {project.brief && (
                <p className="line-clamp-4 max-w-180 text-body font-medium whitespace-pre-line text-ink-soft">
                    {project.brief}
                </p>
            )}
            <Card
                title={t("projects.documentsTitle")}
                action={<ProjectProgress project={project} className="w-44 text-[13px] text-ink-soft" />}
                className="flex-1"
            >
                {project.documents.length ? (
                    <CardList>
                        {project.documents.map((document) => (
                            <li key={document.id} className="border-b border-table-line last:border-b-0">
                                <DocumentRow document={document} />
                            </li>
                        ))}
                    </CardList>
                ) : (
                    <CardEmpty>{t("projects.noDocumentsHint")}</CardEmpty>
                )}
            </Card>
        </>
    );
}

function DocumentRow({ document: { title, kind, status } }: { document: ProjectDocument }) {
    const { t } = useTranslation();
    return (
        <div className="flex h-17.5 items-center gap-3.5 px-5.5">
            <Icon name={KIND_ICONS[kind]} className="text-muted" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[15px] leading-5 font-semibold text-ink">
                    {title ?? t(`documentKinds.${kind}`)}
                </span>
                {title && (
                    <span className="truncate text-sm font-medium text-muted">
                        {t(`documentKinds.${kind}`)}
                    </span>
                )}
            </span>
            <DocumentBadge status={status} />
        </div>
    );
}

function ProjectPageSkeleton() {
    return (
        <>
            <PageHeaderSkeleton />
            <Loading className="flex min-h-0 flex-1 flex-col">
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-panel border border-line">
                    <div className="flex h-13.5 shrink-0 items-center justify-between px-5.5">
                        <Skeleton className="h-5 w-32" />
                        <Skeleton className="w-44" />
                    </div>
                    <CardListSkeleton />
                </div>
            </Loading>
        </>
    );
}
