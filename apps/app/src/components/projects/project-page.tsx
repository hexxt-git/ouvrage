import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { TASK_LISTS, type EditedDocument, type ProjectTask, type TaskList } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { AvatarStack, Badge } from "@ouvrage/ui/table";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ouvrage/ui/tabs";
import { toast } from "@ouvrage/ui/toast";
import { SteelBlocks } from "@/components/brand/steel-blocks";
import { Card, CardEmpty, CardList, CardRowSkeletons } from "@/components/common/card";
import { Loading } from "@/components/common/loading";
import { BreadcrumbBar } from "@/components/shell/breadcrumb-bar";
import { timeAgo } from "@/libs/time-ago";
import { useTRPC } from "@/trpc";
import { DocumentIcon } from "./document-icon";
import { DocumentBadge } from "./project-status";
import { ProjectTasks } from "./project-tasks";
import type { ProjectView } from "./project-view";

const columnsClass = "grid gap-4 xl:min-h-0 xl:flex-1 xl:grid-cols-[1.6fr_1fr] xl:grid-rows-[minmax(0,1fr)]";

/** One project: what waits on whom, beside its documents. Documents open nowhere yet. */
export function ProjectPage({
    id,
    view,
    onViewChange,
}: {
    id: string;
    view: ProjectView;
    onViewChange: (view: ProjectView) => void;
}) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const { data: project, isError } = useQuery(trpc.projects.get.queryOptions({ id }));
    const crumbs = (name: ReactNode, actions?: ReactNode) => (
        <BreadcrumbBar to="/projects" parent={t("projects.title")} actions={actions}>
            {name}
        </BreadcrumbBar>
    );
    if (isError) return crumbs(<h1 className="truncate">{t("projects.notFound")}</h1>);
    if (!project) {
        return (
            <>
                {crumbs(<Skeleton className="w-40" />)}
                <ProjectPageSkeleton />
            </>
        );
    }
    const started = project.documents.length > 0;
    return (
        <>
            {crumbs(
                <span className="flex items-baseline gap-3">
                    <h1 className="truncate">{project.name}</h1>
                    {project.client && (
                        <span className="truncate text-sm font-medium text-muted">{project.client}</span>
                    )}
                </span>,
                <span className="flex shrink-0 items-center gap-3">
                    <AvatarStack people={project.people} />
                    {started && <NewDocumentButton />}
                </span>,
            )}
            {started ? (
                <div className={columnsClass}>
                    <div className="flex min-h-0 min-w-0 flex-col gap-4">
                        <TasksCard
                            tasks={project.tasks}
                            list={view.tasks ?? "mine"}
                            onListChange={(list) =>
                                onViewChange({ tasks: list === "mine" ? undefined : list })
                            }
                        />
                        <KnowledgeBaseCard />
                    </div>
                    <DocumentsCard documents={project.documents} />
                </div>
            ) : (
                <div className="flex min-h-0 flex-1 flex-col gap-4">
                    <section className="relative flex shrink-0 flex-col items-start gap-5 rounded-panel bg-brand px-8 py-10 font-display text-brand-ink">
                        <SteelBlocks />
                        <div className="relative flex flex-col gap-1">
                            <h2 className="text-[1.75rem] leading-9 font-extrabold tracking-[-0.02em] text-ink">
                                {t("projects.noDocuments")}
                            </h2>
                            <p className="text-subtitle font-medium">{t("projects.noDocumentsHint")}</p>
                        </div>
                        <NewDocumentButton strong />
                    </section>
                    <KnowledgeBaseCard grow />
                </div>
            )}
        </>
    );
}

function NewDocumentButton({ strong = false }: { strong?: boolean }) {
    const { t } = useTranslation();
    const label = t("projects.newDocument");
    return (
        <Button
            size={strong ? "lg" : "md"}
            className={
                strong ? "relative border-ink bg-ink text-surface shadow-none hover:bg-ink/85" : undefined
            }
            onClick={() => toast.error(t("nav.unavailable", { name: label }))}
        >
            <Icon name="add" />
            {label}
        </Button>
    );
}

function TasksCard({
    tasks,
    list,
    onListChange,
}: {
    tasks: ProjectTask[];
    list: TaskList;
    onListChange: (list: TaskList) => void;
}) {
    const { t } = useTranslation();
    const of = (name: TaskList) => tasks.filter((task) => task.list === name);
    return (
        <Card className="flex-1">
            <Tabs
                value={list}
                onValueChange={(value) => onListChange(value as TaskList)}
                className="flex min-h-0 flex-1 flex-col"
            >
                <TabsList aria-label={t("projects.tasks.label")}>
                    {TASK_LISTS.map((name) => (
                        <TabsTab key={name} value={name}>
                            {t(`projects.tasks.lists.${name}`)}{" "}
                            <span className="ms-1 text-[13px] tabular-nums">{of(name).length}</span>
                        </TabsTab>
                    ))}
                </TabsList>
                {TASK_LISTS.map((name) => (
                    <TabsPanel key={name} value={name} className="flex min-h-0 flex-1 flex-col">
                        <ProjectTasks list={name} tasks={of(name)} />
                    </TabsPanel>
                ))}
            </Tabs>
        </Card>
    );
}

/** `grow` fills what is left of the page. */
function KnowledgeBaseCard({ grow = false }: { grow?: boolean }) {
    const { t } = useTranslation();
    return (
        <Card
            title={t("nav.knowledgeBase")}
            action={<Badge>{t("projects.comingSoon")}</Badge>}
            className={grow ? "flex-1" : "shrink-0"}
        >
            <CardEmpty className={cn("py-10", grow && "flex flex-1 items-center justify-center text-center")}>
                {t("projects.knowledgeBaseHint")}
            </CardEmpty>
        </Card>
    );
}

function DocumentsCard({ documents }: { documents: EditedDocument[] }) {
    const { t } = useTranslation();
    const approved = documents.filter(({ status }) => status === "approved").length;
    return (
        <Card
            title={t("projects.documentsTitle")}
            action={
                <span className="shrink-0 font-display text-sm font-semibold text-muted tabular-nums">
                    {t("projects.approved", { approved, count: documents.length })}
                </span>
            }
        >
            <CardList>
                {documents.map((document) => (
                    <li key={document.id}>
                        <DocumentRow document={document} />
                    </li>
                ))}
            </CardList>
        </Card>
    );
}

function DocumentRow({ document: { title, kind, status, updatedAt } }: { document: EditedDocument }) {
    const { t, i18n } = useTranslation();
    return (
        <BaseButton
            title={`${title}\n${t(`documentKinds.${kind}`)}`}
            onClick={() => toast.error(t("nav.unavailable", { name: title }))}
            className="flex w-full cursor-pointer items-center gap-3.5 px-5.5 py-3 text-start transition-colors outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
            <DocumentIcon kind={kind} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[15px] leading-5 font-semibold text-ink">{title}</span>
                <span className="sr-only">{t(`documentKinds.${kind}`)}</span>
                <time
                    dateTime={updatedAt.toISOString()}
                    className="truncate text-sm font-medium text-muted tabular-nums"
                >
                    {t("projects.edited", { time: timeAgo(updatedAt, i18n.resolvedLanguage) })}
                </time>
            </span>
            <DocumentBadge status={status} />
        </BaseButton>
    );
}

function ProjectPageSkeleton() {
    return (
        <Loading className="flex min-h-0 flex-1 flex-col">
            <div className={columnsClass}>
                <div className="flex min-h-0 flex-col gap-4">
                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-panel border border-line">
                        <div className="flex h-13.5 shrink-0 items-center bg-band px-5.5">
                            <Skeleton className="h-5 w-64" />
                        </div>
                        <Skeleton className="mx-5.5 my-4.5 h-32 shrink-0 rounded-card" />
                        <CardRowSkeletons count={2} />
                    </div>
                    <KnowledgeBaseCard />
                </div>
                <div className="flex min-h-0 flex-col overflow-hidden rounded-panel border border-line">
                    <div className="flex h-13.5 shrink-0 items-center justify-between px-5.5">
                        <Skeleton className="h-5 w-32" />
                        <Skeleton className="w-28" />
                    </div>
                    <div className="border-t border-table-line">
                        <CardRowSkeletons count={4} />
                    </div>
                </div>
            </div>
        </Loading>
    );
}
