import { useTranslation } from "react-i18next";
import type { ProjectTask, TaskList } from "@ouvrage/shared";
import { Link } from "@tanstack/react-router";
import { Button, buttonClass } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Avatar } from "@ouvrage/ui/table";
import { toast } from "@ouvrage/ui/toast";
import { CardEmpty, CardList } from "@/components/common/card";
import { timeAgo } from "@/libs/time-ago";
import { DocumentIcon } from "./document-icon";

/** One list of a project's tasks. The first of your own stands out as the next thing to do. */
export function ProjectTasks({
    project,
    list,
    tasks,
}: {
    project: string;
    list: TaskList;
    tasks: ProjectTask[];
}) {
    const { t } = useTranslation();
    if (!tasks.length) return <CardEmpty>{t(`projects.tasks.none.${list}`)}</CardEmpty>;
    const next = list === "mine" ? tasks[0] : undefined;
    const rest = next ? tasks.slice(1) : tasks;
    return (
        <>
            {next && <NextTask project={project} task={next} />}
            {rest.length > 0 && (
                <CardList>
                    {rest.map((task) => (
                        <TaskRow key={task.id} project={project} task={task} />
                    ))}
                </CardList>
            )}
        </>
    );
}

function useTaskText({ type, list, document, count, summary, at, ask }: ProjectTask) {
    const { t, i18n } = useTranslation();
    const done = list === "done";
    const title = {
        answer: ask?.prompt ?? t(done ? "projects.tasks.answered" : "projects.tasks.answer", { count }),
        review: t(done ? "projects.tasks.reviewed" : "projects.tasks.review", { title: document.title }),
        fix: count > 1 ? t("projects.tasks.fix", { count }) : summary,
    }[type];
    const about = [
        ask && list === "mine" && t("projects.tasks.askedBy", { name: ask.from.name }),
        document.title || t("projects.newDocument"),
    ];
    return { title, about: about.filter(Boolean).join(" · "), time: timeAgo(at, i18n.resolvedLanguage) };
}

function TaskRow({ project, task }: { project: string; task: ProjectTask }) {
    const { title, about, time } = useTaskText(task);
    const { list, type, document, person } = task;
    const note = [list !== "mine" && person.name, type !== "review" && about, time];
    return (
        <li className="flex items-center gap-3.5 border-b border-table-line px-5.5 py-3 last:border-b-0">
            <DocumentIcon kind={document.kind} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[15px] leading-5 font-semibold text-ink" title={title}>
                    {title}
                </span>
                <span className="truncate text-sm font-medium text-muted">
                    {note.filter(Boolean).join(" · ")}
                </span>
            </span>
            {list !== "mine" && <Avatar {...person} className="size-8 text-[11px]" />}
            <TaskButton project={project} task={task} title={title} />
        </li>
    );
}

const BLOCKS = [
    "top-0 left-0 h-1/2 w-[18%]",
    "top-0 left-[44%] h-2/5 w-1/5",
    "top-[46%] left-[70%] h-[54%] w-[30%]",
    "top-[64%] left-[18%] h-[36%] w-[26%]",
];

function NextTask({ project, task }: { project: string; task: ProjectTask }) {
    const { title, about, time } = useTaskText(task);
    return (
        <section className="relative mx-5.5 my-4.5 flex shrink-0 items-center gap-5 overflow-hidden rounded-card bg-brand px-6.5 py-6 font-display text-brand-ink">
            {BLOCKS.map((block) => (
                <span key={block} aria-hidden="true" className={cn("absolute bg-block", block)} />
            ))}
            <DocumentIcon kind={task.document.kind} size="lg" tone="onBrand" />
            <div className="relative flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="truncate text-sm font-medium">{about}</p>
                <h2 className="text-2xl leading-8 font-extrabold tracking-[-0.02em] text-balance text-ink">
                    {title}
                </h2>
                <p className="text-subtitle font-medium">{time}</p>
            </div>
            <TaskButton project={project} task={task} title={title} strong />
        </section>
    );
}

/** Where the step is taken. The questions of a sample project aren't anywhere. */
function TaskButton({
    project,
    task: { list, type, document, ask },
    title,
    strong,
}: {
    project: string;
    task: ProjectTask;
    title: string;
    strong?: boolean;
}) {
    const { t } = useTranslation();
    if (list === "done") return null;
    const look = strong ? "relative border-ink bg-ink text-surface shadow-none hover:bg-ink/85" : "";
    const link = (label: string) => ({
        className: buttonClass(strong ? "primary" : "outline", "md", cn("shrink-0", look)),
        "aria-label": `${label}: ${title}`,
        children: label,
    });
    if (type !== "answer")
        return (
            <Link
                to="/projects/$id/documents/$documentId"
                params={{ id: project, documentId: document.id }}
                {...link(t(`projects.tasks.actions.${list === "others" ? "fix" : type}`))}
            />
        );
    if (ask && list === "mine")
        return (
            <Link
                to="/projects/$id/answer/$askId"
                params={{ id: project, askId: ask.id }}
                {...link(t("interview.end.answer"))}
            />
        );
    if (ask)
        return (
            <Link
                to="/projects/$id/new"
                params={{ id: project }}
                search={{ interview: ask.interviewId, edit: ask.questionId }}
                {...link(t("projects.tasks.actions.fix"))}
            />
        );
    const label = t(`projects.tasks.actions.${list === "others" ? "remind" : "answer"}`);
    return (
        <Button
            variant={strong ? "primary" : "outline"}
            className={cn("shrink-0", look)}
            aria-label={`${label}: ${title}`}
            onClick={() => toast.error(t("nav.unavailable", { name: label }))}
        >
            {label}
        </Button>
    );
}
