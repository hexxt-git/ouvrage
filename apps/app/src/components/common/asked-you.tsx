import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { ProjectQuestion } from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import { Avatar } from "@ouvrage/ui/table";

/** A question a colleague sent to the reader, with the way to answer it. */
export function AskedYou({
    project,
    question: { id, prompt, title, from },
    more = 0,
}: {
    /** The project's id. */
    project: string;
    question: Pick<ProjectQuestion, "id" | "prompt" | "title" | "from">;
    /** How many others wait behind this one. */
    more?: number;
}) {
    const { t } = useTranslation();
    const { name } = from;
    const label = t("interview.end.answer");
    const asks = title ? t("projects.asksYouFor", { name, title }) : t("projects.asksYou", { name });
    return (
        <div className="flex items-center gap-3.5 px-5.5 py-3 max-md:px-4">
            <Avatar {...from} className="size-8 text-[11px]" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span
                    className="truncate text-[15px] leading-5 font-semibold text-ink max-md:line-clamp-2 max-md:whitespace-normal"
                    title={prompt}
                >
                    {prompt}
                </span>
                <span className="truncate text-sm font-medium text-muted tabular-nums">
                    {more ? `${asks} · ${t("overview.moreQuestions", { count: more })}` : asks}
                </span>
            </span>
            <Link
                to="/projects/$id/answer/$askId"
                params={{ id: project, askId: id }}
                aria-label={`${label}: ${prompt}`}
                className={buttonClass("outline", "md", "shrink-0")}
            >
                {label}
            </Link>
        </div>
    );
}
