import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { AuditDetail, AuditFinding, AuditPlace, AuditReport, AuditSeverity } from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ouvrage/ui/menu";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Badge } from "@ouvrage/ui/table";
import { toast } from "@ouvrage/ui/toast";
import { Card } from "@/components/common/card";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Loading } from "@/components/common/loading";
import { Musing } from "@/components/common/musing";
import { BreadcrumbBar } from "@/components/shell/breadcrumb-bar";
import { localeOf } from "@/i18n";
import { useTRPC } from "@/trpc";
import { reasonText, SeverityMark } from "./audit-parts";
import { FactsForm } from "./facts-form";

const SEVERITIES: AuditSeverity[] = ["error", "warning", "info"];

/** An entry of the knowledge base a rule rests on, by its title. */
function SourceLink({ id }: { id: string }) {
    const { i18n } = useTranslation();
    const trpc = useTRPC();
    const entry = useQuery(
        trpc.knowledge.entry.queryOptions({ id, locale: localeOf(i18n.resolvedLanguage) }),
    );
    const [area, slug] = id.split("/");
    return (
        <Link
            to="/knowledge/ouvrage/$area/$slug"
            params={{ area: area!, slug: slug! }}
            className="inline-flex items-center gap-1 font-medium text-link hover:underline"
        >
            <Icon name="book" className="size-3.5" />
            {entry.data?.title ?? <Skeleton className="inline-block h-3.5 w-32" />}
        </Link>
    );
}

function Places({ places }: { places: AuditPlace[] }) {
    const { t } = useTranslation();
    return (
        <ul className="flex flex-col gap-2">
            {places.map(({ quote, section }) => (
                <li key={`${section}\u0000${quote}`} className="border-s-2 border-line-strong ps-3">
                    <q className="text-body text-ink">{quote}</q>
                    <p className="text-help text-muted">{t("audit.where", { section })}</p>
                </li>
            ))}
        </ul>
    );
}

function Sources({ ids }: { ids: string[] }) {
    const { t } = useTranslation();
    return (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-help">
            <span className="text-muted">{t("audit.sources")}</span>
            {ids.map((id) => (
                <SourceLink key={id} id={id} />
            ))}
        </p>
    );
}

function FindingRow({ finding }: { finding: AuditFinding }) {
    const { t, i18n } = useTranslation();
    return (
        <li className="flex gap-3 border-b border-table-line px-5.5 py-4 max-md:px-4 last:border-b-0">
            <SeverityMark severity={finding.severity} className="mt-1 self-start" />
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-control font-bold text-ink">
                        {t(`audit.rules.${finding.rule}.title`)}
                    </h3>
                    <Badge className="h-6">{t(`audit.evidence.${finding.evidence}`)}</Badge>
                    <span className="font-display text-help text-muted tabular-nums">{finding.rule}</span>
                </div>
                <ul className="flex flex-col gap-1 text-body text-ink">
                    {finding.reasons.map((reason, index) => (
                        <li key={index}>{reasonText(t, i18n.resolvedLanguage, reason)}</li>
                    ))}
                </ul>
                {finding.places.length > 0 && <Places places={finding.places} />}
                <p className="text-help text-ink-soft">{t(`audit.rules.${finding.rule}.why`)}</p>
                <Sources ids={finding.sources} />
            </div>
        </li>
    );
}

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
    return (
        <section className="flex flex-col">
            <h2 className="flex items-center gap-2 border-b border-table-line bg-band px-5.5 py-2.5 max-md:px-4 font-display text-label font-bold text-ink">
                {title}
                <span className="font-medium text-muted tabular-nums">{count}</span>
            </h2>
            <ul>{children}</ul>
        </section>
    );
}

function Report({ report, confirmed }: { report: AuditReport; confirmed: boolean }) {
    const { t } = useTranslation();
    const factName = (id: string) => t(`audit.facts.labels.${id}` as never);
    const list = (ids: string[]) => ids.map(factName).join(", ");
    return (
        <div className="relative min-h-0 flex-1 overflow-y-auto">
            {!confirmed && (
                <p className="flex items-center gap-2 border-b border-table-line px-5.5 py-3 max-md:px-4 text-help text-ink-soft">
                    <Icon name="info" className="size-4 shrink-0" />
                    {t("audit.proposedNote")}
                </p>
            )}
            {!report.counts.error && !report.counts.warning && (
                <p className="flex items-center gap-2 border-b border-table-line px-5.5 py-4 max-md:px-4 font-display text-subtitle font-medium text-positive">
                    <Icon name="check" className="size-4.5" />
                    {t("audit.clean")}
                </p>
            )}
            {SEVERITIES.map((severity) => {
                const findings = report.findings.filter((finding) => finding.severity === severity);
                return (
                    findings.length > 0 && (
                        <Section
                            key={severity}
                            title={t(`audit.sections.${severity}`)}
                            count={findings.length}
                        >
                            {findings.map((finding) => (
                                <FindingRow key={finding.rule} finding={finding} />
                            ))}
                        </Section>
                    )
                );
            })}
            {report.toConfirm.length > 0 && (
                <Section title={t("audit.sections.toConfirm")} count={report.toConfirm.length}>
                    {report.toConfirm.map(({ rule, needs }) => (
                        <li
                            key={rule}
                            className="flex gap-3 border-b border-table-line px-5.5 py-3 max-md:px-4 last:border-b-0"
                        >
                            <Icon name="info" className="mt-0.5 size-4.5 shrink-0 text-ink-soft" />
                            <div className="flex flex-col gap-0.5">
                                <span className="font-display text-control font-semibold text-ink">
                                    {t(`audit.rules.${rule}.title`)}
                                </span>
                                <span className="text-help text-muted">
                                    {t("audit.needs", { facts: list(needs) })}
                                </span>
                            </div>
                        </li>
                    ))}
                </Section>
            )}
            {report.passed.length > 0 && (
                <Section title={t("audit.sections.passed")} count={report.passed.length}>
                    {report.passed.map(({ rule, places }) => (
                        <li
                            key={rule}
                            className="flex gap-3 border-b border-table-line px-5.5 py-3 max-md:px-4 last:border-b-0"
                        >
                            <Icon name="check" className="mt-0.5 size-4.5 shrink-0 text-positive" />
                            <div className="flex min-w-0 flex-col gap-0.5">
                                <span className="font-display text-control font-semibold text-ink">
                                    {t(`audit.rules.${rule}.title`)}
                                </span>
                                {places[0] && (
                                    <span className="truncate text-help text-muted">
                                        {t("audit.where", { section: places[0].section })}
                                    </span>
                                )}
                            </div>
                        </li>
                    ))}
                </Section>
            )}
        </div>
    );
}

function RemoveMenu({ audit }: { audit: AuditDetail }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const [asking, setAsking] = useState(false);
    const remove = useMutation(
        trpc.audits.remove.mutationOptions({
            onSuccess: () => {
                toast.success(t("audit.removed"));
                void navigate({ to: "/audit" });
                void queryClient.invalidateQueries({ queryKey: trpc.audits.list.pathKey() });
            },
            onError: () => toast.error(t("common.tryAgain")),
        }),
    );
    return (
        <>
            <Menu>
                <MenuTrigger
                    aria-label={t("audit.menu")}
                    className={buttonClass("ghost", "md", "size-9.5 px-0 hover:bg-ink/6 data-open:bg-ink/6")}
                >
                    <Icon name="more" className="text-ink-soft" />
                </MenuTrigger>
                <MenuContent align="end">
                    <MenuItem value="remove" destructive onSelect={() => setAsking(true)}>
                        {t("audit.remove")}
                    </MenuItem>
                </MenuContent>
            </Menu>
            <ConfirmDialog
                title={t("audit.removeTitle")}
                body={t("audit.removeBody", { name: audit.title ?? audit.name })}
                confirm={t("audit.remove")}
                open={asking}
                onOpenChange={setAsking}
                onConfirm={() => remove.mutate({ id: audit.id })}
            />
        </>
    );
}

function ReportSkeleton() {
    return (
        <Loading className="flex min-h-0 flex-1 gap-5.5">
            <div className="flex flex-1 flex-col gap-3 rounded-panel border border-line p-5.5">
                {["w-2/5", "w-3/5", "w-1/2", "w-2/3"].map((width) => (
                    <div key={width} className="flex flex-col gap-2 py-2">
                        <Skeleton className={cn("h-5", width)} />
                        <Skeleton className="h-3.5 w-4/5" />
                    </div>
                ))}
            </div>
            <div className="hidden w-88 flex-col gap-4 rounded-panel border border-line p-5.5 lg:flex">
                {Array.from({ length: 6 }, (_, index) => (
                    <Skeleton key={index} className="h-10 w-full" />
                ))}
            </div>
        </Loading>
    );
}

/** One audit: what the document breaks and why, beside the facts it was judged on. */
export function AuditReportPage({ id }: { id: string }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const audit = useQuery(trpc.audits.get.queryOptions({ id }));
    const data = audit.data;
    const missing = audit.error?.data?.code === "NOT_FOUND";

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-5.5 max-md:gap-4">
            <BreadcrumbBar
                to="/audit"
                parent={t("audit.title")}
                actions={data?.canRemove && <RemoveMenu audit={data} />}
            >
                {data ? (data.title ?? data.name) : <Skeleton className="h-6 w-64" />}
            </BreadcrumbBar>
            {audit.isPending ? (
                <ReportSkeleton />
            ) : audit.isError ? (
                <p role="alert" className="font-display text-subtitle font-medium text-muted">
                    {t(missing ? "audit.notFound" : "audit.loadFailed")}
                </p>
            ) : data!.status === "reading" ? (
                <div className="flex flex-1 items-center justify-center">
                    <Musing about="look" label={t("audit.reading")} />
                </div>
            ) : data!.status === "failed" || !data!.report ? (
                <p role="alert" className="font-display text-subtitle font-medium text-muted">
                    {t("audit.readingFailed")}
                </p>
            ) : (
                <div className="relative flex min-h-0 flex-1 gap-5.5 max-lg:flex-col max-lg:overflow-y-auto max-md:gap-4">
                    <Card className="min-h-0 flex-1 max-lg:flex-none">
                        {data!.incomplete && (
                            <p className="border-b border-table-line px-5.5 py-3 max-md:px-4 text-help text-muted">
                                {data!.incomplete}
                            </p>
                        )}
                        <Report report={data!.report} confirmed={data!.confirmed} />
                    </Card>
                    <Card title={t("audit.facts.title")} className="min-h-0 max-lg:flex-none lg:w-88">
                        <div className="relative min-h-0 flex-1 overflow-y-auto px-5.5 pb-5.5 max-md:px-4">
                            <FactsForm
                                key={String(data!.confirmed) + JSON.stringify(data!.facts)}
                                audit={data!}
                            />
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
}
