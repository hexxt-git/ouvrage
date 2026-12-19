import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { ProjectDetails } from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import { Icon } from "@ouvrage/ui/icon";
import { BannerArt } from "@/components/brand/banner-art";

/** How far along the project is, what it waits for, and the way to a new document. */
export function ProjectBanner({ project }: { project: ProjectDetails }) {
    const { t } = useTranslation();
    const { title, lede } = useProgress(project);
    return (
        <section className="relative flex shrink-0 flex-col items-start gap-4.5 rounded-panel bg-brand px-6 py-5.5 max-md:px-5 max-md:py-5 font-display text-brand-ink short:gap-3 short:py-4">
            <BannerArt className="-top-24" />
            <div className="relative flex flex-col gap-1 xl:max-w-170">
                <h2 className="text-[1.75rem] leading-9 font-extrabold tracking-[-0.02em] text-ink tabular-nums">
                    {title}
                </h2>
                <p className="text-subtitle font-medium text-pretty tabular-nums">{lede}</p>
            </div>
            <Link
                to="/projects/$id/new"
                params={{ id: project.id }}
                className={buttonClass(
                    "primary",
                    "lg",
                    "relative border-ink bg-ink text-surface shadow-none hover:bg-ink/85",
                )}
            >
                <Icon name="add" />
                {t("projects.newDocument")}
            </Link>
        </section>
    );
}

function useProgress({ documents, interviews, openIssues, questions }: ProjectDetails) {
    const { t } = useTranslation();
    const asked = questions.filter(({ mine }) => mine);
    const [first] = asked;
    const reviews = documents.filter(({ status }) => status === "review").length;
    const approved = documents.filter(({ status }) => status === "approved").length;
    const waiting = [
        first &&
            (asked.length > 1
                ? t("projects.banner.questions", { count: asked.length })
                : t("projects.banner.asked", { name: first.from.name })),
        openIssues.length > 0 && t("projects.banner.issues", { count: openIssues.length }),
        reviews > 0 && t("projects.banner.reviews", { count: reviews }),
    ]
        .filter(Boolean)
        .join(" ");
    if (documents.length)
        return {
            title: t("projects.banner.approved", { approved, count: documents.length }),
            lede:
                waiting ||
                t(approved === documents.length ? "projects.banner.complete" : "projects.banner.clear"),
        };
    return interviews?.length
        ? { title: t("projects.banner.preparing"), lede: waiting || t("projects.banner.preparingLede") }
        : { title: t("projects.banner.first"), lede: waiting || t("projects.banner.firstLede") };
}
