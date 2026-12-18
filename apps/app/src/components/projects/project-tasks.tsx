import { useTranslation } from "react-i18next";
import type { ProjectTask, TaskList } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Avatar } from "@ouvrage/ui/table";
import { toast } from "@ouvrage/ui/toast";
import { CardEmpty, CardList } from "@/components/common/card";
import { timeAgo } from "@/libs/time-ago";
import { DocumentIcon } from "./document-icon";

/** One list of a project's tasks. The first of your own stands out as the next thing to do. */
export function ProjectTasks({ list, tasks }: { list: TaskList; tasks: ProjectTask[] }) {
    const { t } = useTranslation();
    if (!tasks.length) return <CardEmpty>{t(`projects.tasks.none.${list}`)}</CardEmpty>;
    const next = list === "mine" ? tasks[0] : undefined;
    const rest = next ? tasks.slice(1) : tasks;
    return (
        <>
            {next && <NextTask task={next} />}
            {rest.length > 0 && (
                <CardList>
                    {rest.map((task) => (
                        <TaskRow key={task.id} task={task} />
                    ))}
                </CardList>
            )}
        </>
    );
}

function useTaskText({ type, list, document, count, summary, at }: ProjectTask) {
    const { t, i18n } = useTranslation();
    const done = list === "done";
    const title = {
        answer: t(done ? "projects.tasks.answered" : "projects.tasks.answer", { count }),
        review: t(done ? "projects.tasks.reviewed" : "projects.tasks.review", { title: document.title }),
        fix: summary,
    }[type];
    return { title, time: timeAgo(at, i18n.resolvedLanguage) };
}

function TaskRow({ task }: { task: ProjectTask }) {
    const { title, time } = useTaskText(task);
    const { list, type, document, person } = task;
    const note = [list !== "mine" && person.name, type !== "review" && document.title, time];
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
            <TaskButton task={task} title={title} />
        </li>
    );
}

const BLOCKS = [
    "top-0 left-0 h-1/2 w-[18%]",
    "top-0 left-[44%] h-2/5 w-1/5",
    "top-[46%] left-[70%] h-[54%] w-[30%]",
    "top-[64%] left-[18%] h-[36%] w-[26%]",
];

function NextTask({ task }: { task: ProjectTask }) {
    const { title, time } = useTaskText(task);
    return (
        <section className="relative mx-5.5 my-4.5 flex shrink-0 items-center gap-5 overflow-hidden rounded-card bg-brand px-6.5 py-6 font-display text-brand-ink">
            {BLOCKS.map((block) => (
                <span key={block} aria-hidden="true" className={cn("absolute bg-graphite/7", block)} />
            ))}
            <DocumentIcon kind={task.document.kind} size="lg" tone="onBrand" />
            <div className="relative flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="truncate text-sm font-medium">{task.document.title}</p>
                <h2 className="text-2xl leading-8 font-extrabold tracking-[-0.02em] text-balance text-ink">
                    {title}
                </h2>
                <p className="text-subtitle font-medium">{time}</p>
            </div>
            <TaskButton task={task} title={title} strong />
        </section>
    );
}

/** The interview, the editor and reminders aren't built yet. */
function TaskButton({ task, title, strong }: { task: ProjectTask; title: string; strong?: boolean }) {
    const { t } = useTranslation();
    if (task.list === "done") return null;
    const label = t(`projects.tasks.actions.${task.list === "others" ? "remind" : task.type}`);
    return (
        <Button
            variant={strong ? "primary" : "outline"}
            className={cn(
                "shrink-0",
                strong && "relative border-ink bg-ink text-surface shadow-none hover:bg-ink/85",
            )}
            aria-label={`${label}: ${title}`}
            onClick={() => toast.error(t("nav.unavailable", { name: label }))}
        >
            {label}
        </Button>
    );
}
