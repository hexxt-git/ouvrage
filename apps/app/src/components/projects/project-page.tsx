import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import {
    TASK_LISTS,
    type EditedDocument,
    type OpenInterview,
    type ProjectDetails,
    type ProjectTask,
    type TaskList,
} from "@ouvrage/shared";
import { Button, buttonClass } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { AvatarStack, Badge } from "@ouvrage/ui/table";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ouvrage/ui/tabs";
import { SteelBlocks } from "@/components/brand/steel-blocks";
import { Card, CardEmpty, CardList, CardRowSkeletons } from "@/components/common/card";
import { Loading } from "@/components/common/loading";
import { RichTextLine, RichTextView } from "@/components/common/rich-text/rich-text-view";
import { ProjectKnowledge, ProjectKnowledgeSkeleton } from "@/components/knowledge/project-knowledge";
import { BreadcrumbBar } from "@/components/shell/breadcrumb-bar";
import { timeAgo } from "@/libs/time-ago";
import { useTRPC } from "@/trpc";
import { DocumentIcon } from "./document-icon";
import { DocumentMenu } from "./document-menu";
import { PreparingMenu } from "./preparing-menu";
import { ProjectMenu, useArchive } from "./project-menu";
import { ProjectPeople } from "./project-people";
import { DocumentBadge } from "./project-status";
import { ProjectTasks } from "./project-tasks";
import type { ProjectView } from "./project-view";

const columnsClass = "grid gap-4 xl:min-h-0 xl:flex-1 xl:grid-cols-[1.6fr_1fr] xl:grid-rows-[minmax(0,1fr)]";

/** One project: what waits on whom, beside its documents. */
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
    const { archivedAt } = project;
    const started =
        project.documents.length > 0 || project.tasks.length > 0 || Boolean(project.interviews?.length);
    return (
        <>
            {crumbs(
                <span className="flex items-center gap-3">
                    <h1 className="truncate">{project.name}</h1>
                    {project.client && (
                        <span className="truncate text-sm font-medium text-muted">{project.client}</span>
                    )}
                    {archivedAt && <Badge>{t("projects.archive.badge")}</Badge>}
                </span>,
                <span className="flex shrink-0 items-center gap-2.5">
                    {archivedAt ? (
                        <AvatarStack people={project.people} />
                    ) : (
                        <ProjectPeople project={project} />
                    )}
                    {started && !archivedAt && <NewDocumentLink project={project} />}
                    <ProjectMenu
                        project={project}
                        details={project}
                        archived={Boolean(archivedAt)}
                        className="-me-2"
                    />
                </span>,
            )}
            {project.brief && <About brief={project.brief} />}
            {archivedAt ? (
                <ArchivedProject project={project} at={archivedAt} />
            ) : started ? (
                <div className={columnsClass}>
                    <div className="flex min-h-0 min-w-0 flex-col gap-4">
                        <TasksCard
                            project={project.id}
                            tasks={project.tasks}
                            list={view.tasks ?? "mine"}
                            onListChange={(list) =>
                                onViewChange({ tasks: list === "mine" ? undefined : list })
                            }
                        />
                        <ProjectKnowledge projectId={project.id} />
                    </div>
                    <DocumentsCard project={project} />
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
                        <NewDocumentLink project={project} strong />
                    </section>
                    <ProjectKnowledge projectId={project.id} />
                </div>
            )}
        </>
    );
}

/** What the project is about, on two lines at most until it is opened. */
function About({ brief }: { brief: string }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const text = useRef<HTMLDivElement>(null);
    const [long, setLong] = useState(false);
    useEffect(() => {
        const box = text.current!;
        const measure = () => !open && setLong(box.scrollHeight > box.clientHeight + 1);
        const watcher = new ResizeObserver(measure);
        watcher.observe(box);
        return () => watcher.disconnect();
    }, [open, brief]);
    return (
        <section aria-label={t("projects.brief")} className="flex shrink-0 items-end gap-3">
            <div
                ref={text}
                className={cn(
                    "relative max-w-200 min-w-0 text-[15px] leading-6 text-pretty text-ink-soft",
                    open ? "max-h-60 overflow-y-auto" : "line-clamp-2",
                )}
            >
                {open ? <RichTextView markdown={brief} /> : <RichTextLine markdown={brief} />}
            </div>
            {(long || open) && (
                <Button
                    variant="ghost"
                    aria-expanded={open}
                    className="-my-1.5 h-9 shrink-0 px-2.5 text-sm tracking-normal"
                    onClick={() => setOpen(!open)}
                >
                    {t(open ? "projects.less" : "projects.more")}
                </Button>
            )}
        </section>
    );
}

/** A project put away: what it holds, to be read, and the way to bring it back. */
function ArchivedProject({ project, at }: { project: ProjectDetails; at: Date }) {
    const { t, i18n } = useTranslation();
    const { archive, pending } = useArchive();
    return (
        <>
            <section className="flex shrink-0 items-center gap-4 rounded-card bg-band py-3 ps-5 pe-3 font-display">
                <Icon name="archive" className="size-5 text-ink-soft" />
                <p className="min-w-0 flex-1 text-sm font-medium text-pretty text-ink-soft">
                    {t("projects.archive.note", { time: timeAgo(at, i18n.resolvedLanguage) })}
                </p>
                <Button
                    variant="outline"
                    className="shrink-0 bg-surface"
                    disabled={pending}
                    onClick={() => archive(project, false)}
                >
                    {t("projects.archive.restore")}
                </Button>
            </section>
            <div className={columnsClass}>
                <DocumentsCard project={project} />
                <ProjectKnowledge projectId={project.id} readOnly />
            </div>
        </>
    );
}

/** Opens the questions of a new document. */
function NewDocumentLink({ project: { id }, strong = false }: { project: ProjectDetails; strong?: boolean }) {
    const { t } = useTranslation();
    return (
        <Link
            to="/projects/$id/new"
            params={{ id }}
            className={buttonClass(
                "primary",
                strong ? "lg" : "md",
                strong ? "relative border-ink bg-ink text-surface shadow-none hover:bg-ink/85" : undefined,
            )}
        >
            <Icon name="add" />
            {t("projects.newDocument")}
        </Link>
    );
}

function TasksCard({
    project,
    tasks,
    list,
    onListChange,
}: {
    project: string;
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
                        <ProjectTasks project={project} list={name} tasks={of(name)} />
                    </TabsPanel>
                ))}
            </Tabs>
        </Card>
    );
}

function DocumentsCard({
    project: { id: project, documents, interviews = [], canRemove = false, archivedAt },
}: {
    project: ProjectDetails;
}) {
    const { t } = useTranslation();
    const approved = documents.filter(({ status }) => status === "approved").length;
    return (
        <Card
            title={t("projects.documentsTitle")}
            action={
                documents.length > 0 && (
                    <span className="shrink-0 font-display text-sm font-semibold text-muted tabular-nums">
                        {t("projects.approved", { approved, count: documents.length })}
                    </span>
                )
            }
        >
            {documents.length || interviews.length ? (
                <CardList>
                    {interviews.map((interview) => (
                        <li
                            key={interview.id}
                            className="relative flex items-center pe-3 transition-colors hover:bg-hover"
                        >
                            <PreparingRow project={project} interview={interview} />
                            <PreparingMenu projectId={project} interview={interview} />
                        </li>
                    ))}
                    {documents.map((document) => (
                        <li
                            key={document.id}
                            className="relative flex items-center pe-3 transition-colors hover:bg-hover"
                        >
                            <DocumentRow project={project} document={document} />
                            {!archivedAt && <DocumentMenu document={document} canRemove={canRemove} />}
                        </li>
                    ))}
                </CardList>
            ) : (
                <CardEmpty>{t("projects.noDocuments")}</CardEmpty>
            )}
        </Card>
    );
}

const rowClass =
    "flex min-w-0 flex-1 items-center gap-3.5 py-3 ps-5.5 pe-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

/** A document whose questions are still being answered. */
function PreparingRow({
    project,
    interview: { id, title, kind, answers, updatedAt },
}: {
    project: string;
    interview: OpenInterview;
}) {
    const { t, i18n } = useTranslation();
    const name = title ?? t("projects.newDocument");
    return (
        <Link
            to="/projects/$id/new"
            params={{ id: project }}
            search={{ interview: id }}
            title={name}
            className={rowClass}
        >
            <DocumentIcon kind={kind ?? "other"} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[15px] leading-5 font-semibold text-ink">{name}</span>
                <span className="truncate text-sm font-medium text-muted tabular-nums">
                    {t("projects.openInterview", {
                        count: answers,
                        time: timeAgo(updatedAt, i18n.resolvedLanguage),
                    })}
                </span>
            </span>
            <DocumentBadge status="preparing" />
        </Link>
    );
}

function DocumentRow({
    project,
    document: { id, title, kind, status, updatedAt },
}: {
    project: string;
    document: EditedDocument;
}) {
    const { t, i18n } = useTranslation();
    return (
        <Link
            to="/projects/$id/documents/$documentId"
            params={{ id: project, documentId: id }}
            title={`${title}\n${t(`documentKinds.${kind}`)}`}
            className={rowClass}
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
        </Link>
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
                    <ProjectKnowledgeSkeleton />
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
