import { useId, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonClass } from "@ouvrage/ui/button";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import papers from "@/assets/papers.avif";
import { PageHeader } from "@/components/shell/page-header";
import { useTRPC } from "@/trpc";
import { Card } from "@/components/common/card";
import type { OverviewView } from "./overview-view";
import { RecentActivity } from "./recent-activity";
import { WorkCard } from "./work-card";

/** Where to start, then the workspace at a glance: its figures, its open issues, and who did what. */
export function OverviewPage({
    view,
    onViewChange,
}: {
    view: OverviewView;
    onViewChange: (view: OverviewView) => void;
}) {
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
    const month = new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date());
    const health = data?.health;

    return (
        <>
            <PageHeader title={t("overview.title")} subtitle={t("overview.subtitle", { month })} />
            <div className="flex flex-1 flex-col gap-4">
                <section
                    aria-labelledby={startId}
                    className="relative flex flex-col items-start gap-4.5 rounded-panel bg-brand px-6 py-5.5 short:gap-3 short:py-4 font-display text-brand-ink"
                >
                    <HealthArt />
                    <div className="relative flex max-w-140 flex-col gap-1 min-[1400px]:max-w-170">
                        <h2
                            id={startId}
                            className="text-[1.75rem] leading-9 font-extrabold tracking-[-0.02em] text-ink"
                        >
                            {t("overview.start.title")}
                        </h2>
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
                            <p className="text-subtitle font-semibold">
                                {t(health.change < 0 ? "overview.healthDown" : "overview.healthUp", {
                                    score: percent.format(health.score / 100),
                                    count: Math.abs(health.change),
                                })}
                            </p>
                        )}
                    </div>
                </section>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Card className="px-5.5 py-4.5 short:py-3">
                        <Figure
                            label={t("overview.caught")}
                            value={shown(data?.caught)}
                            note={t("overview.caughtNote")}
                        />
                    </Card>
                    <Card className="px-5.5 py-4.5 short:py-3">
                        <Figure
                            label={t("overview.approved")}
                            value={shown(data?.approved)}
                            note={note(t("overview.approvedNote", { count: data?.documents ?? 0 }))}
                        />
                    </Card>
                    <Card className="px-5.5 py-4.5 short:py-3">
                        <Figure
                            label={t("overview.requirements")}
                            value={shown(data?.requirements)}
                            note={t("overview.requirementsNote")}
                        />
                    </Card>
                    <Card className="px-5.5 py-4.5 short:py-3">
                        <Figure
                            label={t("overview.awaiting")}
                            value={shown(data?.awaiting)}
                            note={note(t("overview.awaitingNote", { count: data?.awaiting ?? 0 }))}
                        />
                    </Card>
                </div>
                {/* On wide windows the lists take what is left of the page, and at least 20rem (18 on short ones). */}
                <div className="grid gap-4 xl:min-h-0 xl:shrink-0 xl:grow xl:basis-80 xl:short:basis-72 xl:grid-cols-[1.48fr_1fr] xl:grid-rows-[minmax(0,1fr)]">
                    <WorkCard
                        issues={data?.issues}
                        failed={isError}
                        view={view}
                        onViewChange={onViewChange}
                    />
                    <RecentActivity />
                </div>
            </div>
        </>
    );
}

function Figure({ label, value, note }: { label: string; value: ReactNode; note: ReactNode }) {
    return (
        <div className="flex flex-1 flex-col font-display">
            <p className="text-subtitle font-medium text-muted">{label}</p>
            <div className="mt-1.5 text-[2.5rem] leading-12 font-extrabold tracking-[-0.03em] text-ink">
                {value}
            </div>
            <div className="mt-1 text-subtitle font-medium text-muted short:hidden">{note}</div>
        </div>
    );
}

/** Each block as percentages of the card, from the design: left, top, width, height. */
const BLOCKS = [
    [11.5, 0, 19.3, 27.3],
    [50.2, 0, 19.2, 27.3],
    [0, 27.3, 50.2, 18.1],
    [11.5, 45.4, 19.3, 18.1],
    [50.2, 45.4, 19.2, 18.1],
    [30.8, 63.5, 9.7, 18.2],
    [50.2, 63.5, 9.6, 18.2],
    [21.2, 81.7, 29, 18.3],
    [59.8, 81.7, 9.6, 18.3],
] as const;

/** The steel card's blocks, and the sheets that rise out of its top but stop at its bottom. */
function HealthArt() {
    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 overflow-hidden rounded-panel">
                {BLOCKS.map(([left, top, width, height]) => (
                    <span
                        key={`${left}-${top}`}
                        className="absolute bg-graphite/7"
                        style={{
                            left: `${left}%`,
                            top: `${top}%`,
                            width: `${width}%`,
                            height: `${height}%`,
                        }}
                    />
                ))}
            </div>
            <div className="absolute inset-x-0 -top-28 bottom-0 hidden overflow-hidden rounded-b-panel xl:block">
                <img
                    src={papers}
                    decoding="async"
                    loading="lazy"
                    alt=""
                    width={1024}
                    height={1024}
                    className="absolute top-4.5 -right-12.5 size-115 max-w-none"
                />
            </div>
        </div>
    );
}
