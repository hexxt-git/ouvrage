import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonClass } from "@ouvrage/ui/button";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { useTRPC } from "@/trpc";
import { BannerArt } from "@/components/brand/banner-art";
import { AskedYou } from "@/components/common/asked-you";
import { LawNote } from "@/components/common/law";
import { Figures } from "./figures";
import { RecentActivity } from "./recent-activity";
import { WorkCard } from "./work-card";

/** Where to start, then the workspace at a glance: its figures, its open issues, and who did what. */
export function OverviewPage() {
    const { t, i18n } = useTranslation();
    const startId = useId();
    const locale = i18n.resolvedLanguage;
    const trpc = useTRPC();
    const { data, isPending, isError } = useQuery(trpc.overview.get.queryOptions());
    const number = new Intl.NumberFormat(locale);
    const shown = (value: number | undefined) =>
        isPending ? (
            <Skeleton className="my-1.5 h-9 w-24 rounded-md" />
        ) : value === undefined ? (
            "–"
        ) : (
            number.format(value)
        );
    const note = (text: string) =>
        isPending ? <Skeleton className="my-0.5 w-40" /> : data ? text : "\u00a0";
    const percent = new Intl.NumberFormat(locale, { style: "percent" });
    const health = data?.health;
    const [asked, ...others] = data?.questions ?? [];

    return (
        <>
            <div className="flex flex-1 flex-col gap-4">
                <section
                    aria-labelledby={startId}
                    className="relative flex flex-col items-start gap-4.5 rounded-panel bg-brand px-6 py-5.5 short:gap-3 short:py-4 font-display text-brand-ink"
                >
                    <BannerArt />
                    <div className="relative flex max-w-140 flex-col gap-1 min-[1400px]:max-w-170">
                        <h1
                            id={startId}
                            className="text-[1.75rem] leading-9 font-extrabold tracking-[-0.02em] text-ink"
                        >
                            {t("overview.start.title")}
                        </h1>
                        <p className="text-subtitle font-medium text-pretty short:hidden">
                            {t("overview.start.lede")}
                        </p>
                    </div>
                    <div className="relative flex flex-wrap items-center gap-x-5 gap-y-3">
                        <Link
                            to="/projects/new"
                            className={buttonClass(
                                "primary",
                                "lg",
                                "border-ink bg-ink text-surface shadow-none hover:bg-ink/85",
                            )}
                        >
                            <Icon name="add" />
                            {t("projects.new")}
                        </Link>
                        {isPending && <Skeleton className="w-64" />}
                        {health && (
                            <p className="text-subtitle font-semibold tabular-nums">
                                {health.change === null
                                    ? t("overview.health", { score: percent.format(health.score / 100) })
                                    : t(health.change < 0 ? "overview.healthDown" : "overview.healthUp", {
                                          score: percent.format(health.score / 100),
                                          count: Math.abs(health.change),
                                      })}
                            </p>
                        )}
                    </div>
                </section>
                {asked && (
                    <section
                        aria-label={t("overview.questions")}
                        className="shrink-0 rounded-panel border border-line font-display"
                    >
                        <AskedYou project={asked.project.id} question={asked} more={others.length} />
                    </section>
                )}
                <Figures
                    items={[
                        {
                            label: t("overview.caught"),
                            value: shown(data?.caught),
                            note: t("overview.caughtNote"),
                        },
                        {
                            label: t("overview.approved"),
                            value: shown(data?.approved),
                            note: note(t("overview.approvedNote", { count: data?.documents ?? 0 })),
                        },
                        {
                            label: t("overview.requirements"),
                            value: shown(data?.requirements),
                            note: t("overview.requirementsNote"),
                        },
                        {
                            label: t("overview.awaiting"),
                            value: shown(data?.awaiting),
                            note: note(t("overview.awaitingNote", { count: data?.awaiting ?? 0 })),
                        },
                    ]}
                />
                {/* On wide windows the lists take what is left of the page, and at least 20rem (18 on short ones). */}
                <div className="grid gap-4 xl:min-h-0 xl:shrink-0 xl:grow xl:basis-80 xl:short:basis-72 xl:grid-cols-[1.48fr_1fr] xl:grid-rows-[minmax(0,1fr)]">
                    <WorkCard issues={data?.issues} failed={isError} />
                    <RecentActivity />
                </div>
                <LawNote about="overview" />
            </div>
        </>
    );
}
