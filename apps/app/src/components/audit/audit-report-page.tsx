import type { ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import {
    auditReasonText,
    auditRuleText,
    type AuditDetail,
    type AuditFinding,
    type AuditPlace,
    type AuditSeverity,
    type ReviewIssue,
} from "@ouvrage/shared";
import { Button, buttonClass } from "@ouvrage/ui/button";
import { Icon, type IconName } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Badge } from "@ouvrage/ui/table";
import { toast } from "@ouvrage/ui/toast";
import { Card } from "@/components/common/card";
import { Loading } from "@/components/common/loading";
import { Musing } from "@/components/common/musing";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { CategoryName } from "@/components/editor/category-mark";
import { BreadcrumbBar } from "@/components/shell/breadcrumb-bar";
import { localeOf } from "@/i18n";
import { useTRPC } from "@/trpc";
import { FactsForm } from "./facts-form";
import { SeverityMark } from "./severity-mark";

const SEVERITIES: AuditSeverity[] = ["error", "warning", "info"];
const BADGES = { error: "negative", warning: "waiting", info: "neutral" } as const;

const rowClass = "flex gap-3.5 border-b border-table-line px-5.5 py-4 last:border-b-0 max-md:px-4";
const nameClass = "font-display text-[15px] leading-5.5 font-semibold text-ink";
const quietClass = "font-display text-sm leading-5 font-medium text-muted";

type Document = AuditDetail["document"] & Pick<AuditDetail, "locked">;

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
            className="inline-flex items-center gap-1.5 text-link underline-offset-3 hover:underline"
        >
            <Icon name="book" className="size-4 shrink-0" />
            {entry.data?.title ?? <Skeleton className="inline-block h-4 w-32" />}
        </Link>
    );
}

function Quote({ quote, section }: AuditPlace) {
    const { t } = useTranslation();
    return (
        <div className="border-s-2 border-line-strong ps-3">
            <q className="text-[15px] leading-5.5 text-ink">{quote}</q>
            <p className={quietClass}>
                {t("audit.where", { section, interpolation: { escapeValue: false } })}
            </p>
        </div>
    );
}

/** Opens the editor on one issue, where the assistant can fix it. */
function FixLink({ document, issue }: { document: Document; issue: Pick<ReviewIssue, "id" | "summary"> }) {
    const { t } = useTranslation();
    return (
        <Link
            to="/projects/$id/documents/$documentId"
            params={{ id: document.project.id, documentId: document.id }}
            search={{ issue: issue.id }}
            aria-label={t("audit.fixNamed", { name: issue.summary, interpolation: { escapeValue: false } })}
            className={buttonClass("outline", "md", "h-9 shrink-0 px-3 text-sm tracking-normal")}
        >
            {t("audit.fix")}
        </Link>
    );
}

function FindingRow({
    finding,
    issue,
    document,
}: {
    finding: AuditFinding;
    issue: ReviewIssue;
    document: Document;
}) {
    const { t, i18n } = useTranslation();
    const locale = localeOf(i18n.resolvedLanguage);
    const { title, why } = auditRuleText(locale, finding.rule);
    return (
        <li className={rowClass}>
            <SeverityMark severity={finding.severity} className="h-5.5 self-start" />
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <div className="flex flex-col gap-0.5">
                    <h3 className={nameClass}>{title}</h3>
                    {finding.reasons.map((reason, index) => (
                        <p key={index} className="text-[15px] leading-5.5 text-ink">
                            {auditReasonText(locale, reason)}
                        </p>
                    ))}
                </div>
                {finding.places.map((place) => (
                    <Quote key={`${place.section}\n${place.quote}`} {...place} />
                ))}
                <p className={quietClass}>{why}</p>
                <p className="flex flex-wrap items-center gap-x-3.5 gap-y-1 font-display text-sm leading-5 font-medium text-muted tabular-nums">
                    <span className="sr-only">{t("audit.sources")}</span>
                    <span>
                        {t(`audit.evidence.${finding.evidence}`)} · {finding.rule}
                    </span>
                    {finding.sources.map((id) => (
                        <SourceLink key={id} id={id} />
                    ))}
                </p>
            </div>
            {!document.locked && <FixLink document={document} issue={issue} />}
        </li>
    );
}

/** What the review found by itself. */
function IssueRow({ issue, document }: { issue: ReviewIssue; document: Document }) {
    const { category, summary, explanation, quote, section } = issue;
    return (
        <li className={rowClass}>
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <div className="flex flex-col gap-0.5">
                    <CategoryName category={category} />
                    <h3 className={nameClass}>{summary}</h3>
                </div>
                {quote && <Quote quote={quote} section={section} />}
                <RichTextView markdown={explanation} className="text-sm leading-5 text-muted" />
            </div>
            {!document.locked && <FixLink document={document} issue={issue} />}
        </li>
    );
}

function RuleRow({
    icon,
    tone,
    title,
    children,
}: {
    icon: IconName;
    tone: string;
    title: string;
    children?: ReactNode;
}) {
    return (
        <li className={`${rowClass} py-3`}>
            <Icon name={icon} className={`mt-0.5 size-4.5 shrink-0 ${tone}`} />
            <div className="flex min-w-0 flex-col">
                <span className={nameClass}>{title}</span>
                {children && <span className={`truncate ${quietClass}`}>{children}</span>}
            </div>
        </li>
    );
}

function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
    return (
        <section className="flex flex-col border-b border-table-line last:border-b-0">
            <h2 className="flex items-center gap-2 border-b border-table-line bg-band px-5.5 py-2.5 font-display text-sm leading-5 font-semibold text-ink max-md:px-4">
                {title}
                {count !== undefined && <span className="font-medium text-muted tabular-nums">{count}</span>}
            </h2>
            <ul>{children}</ul>
        </section>
    );
}

/** A finding stays for as long as one of its issues is open in the document. */
function sorted({ report, issues }: AuditDetail) {
    const open: { finding: AuditFinding; issue: ReviewIssue }[] = [];
    const settled: AuditFinding[] = [];
    for (const finding of report?.findings ?? []) {
        const issue = issues.find(({ rule }) => rule === finding.rule);
        if (issue) open.push({ finding, issue });
        else settled.push(finding);
    }
    return { open, settled, found: issues.filter(({ rule }) => !rule) };
}

function Report({ audit }: { audit: AuditDetail }) {
    const { t, i18n } = useTranslation();
    const locale = localeOf(i18n.resolvedLanguage);
    const { report, confirmed, document, reviewing, incomplete, locked } = audit;
    const { open, settled, found } = sorted(audit);
    const on = { ...document, locked };
    const unescaped = { interpolation: { escapeValue: false } };
    return (
        <div className="relative min-h-0 flex-1 overflow-y-auto border-t border-table-line">
            {incomplete && (
                <p className={`border-b border-table-line px-5.5 py-3 max-md:px-4 ${quietClass}`}>
                    {incomplete}
                </p>
            )}
            {report && !confirmed && (
                <p
                    className={`flex items-center gap-2.5 border-b border-table-line px-5.5 py-3 max-md:px-4 ${quietClass}`}
                >
                    <Icon name="info" className="size-4.5 shrink-0" />
                    {t("audit.proposedNote")}
                </p>
            )}
            {SEVERITIES.map((severity) => {
                const shown = open.filter(({ finding }) => finding.severity === severity);
                return (
                    shown.length > 0 && (
                        <Section key={severity} title={t(`audit.sections.${severity}`)} count={shown.length}>
                            {shown.map(({ finding, issue }) => (
                                <FindingRow
                                    key={finding.rule}
                                    finding={finding}
                                    issue={issue}
                                    document={on}
                                />
                            ))}
                        </Section>
                    )
                );
            })}
            {(found.length > 0 || reviewing) && (
                <Section title={t("audit.found")} count={reviewing ? undefined : found.length}>
                    {found.map((issue) => (
                        <IssueRow key={issue.id} issue={issue} document={on} />
                    ))}
                    {reviewing && (
                        <li className="flex justify-center px-5.5 py-6">
                            <Musing about="look" label={t("audit.reviewing")} />
                        </li>
                    )}
                </Section>
            )}
            {!open.length && !found.length && !reviewing && (
                <p className="flex items-center gap-2.5 border-b border-table-line px-5.5 py-4 font-display text-subtitle font-medium text-positive max-md:px-4">
                    <Icon name="check" className="size-4.5 shrink-0" />
                    {t(report ? "audit.clean" : "audit.toFix", { count: 0 })}
                </p>
            )}
            {settled.length > 0 && (
                <Section title={t("audit.settled")} count={settled.length}>
                    {settled.map(({ rule }) => (
                        <RuleRow
                            key={rule}
                            icon="check"
                            tone="text-positive"
                            title={auditRuleText(locale, rule).title}
                        />
                    ))}
                </Section>
            )}
            {report && report.toConfirm.length > 0 && (
                <Section title={t("audit.sections.toConfirm")} count={report.toConfirm.length}>
                    {report.toConfirm.map(({ rule, needs }) => (
                        <RuleRow
                            key={rule}
                            icon="info"
                            tone="text-ink-soft"
                            title={auditRuleText(locale, rule).title}
                        >
                            {t("audit.needs", {
                                facts: needs.map((id) => t(`audit.facts.labels.${id}`)).join(", "),
                                ...unescaped,
                            })}
                        </RuleRow>
                    ))}
                </Section>
            )}
            {report && report.passed.length > 0 && (
                <Section title={t("audit.sections.passed")} count={report.passed.length}>
                    {report.passed.map(({ rule, places }) => (
                        <RuleRow
                            key={rule}
                            icon="check"
                            tone="text-positive"
                            title={auditRuleText(locale, rule).title}
                        >
                            {places[0] && t("audit.where", { section: places[0].section, ...unescaped })}
                        </RuleRow>
                    ))}
                </Section>
            )}
        </div>
    );
}

function Counts({ audit }: { audit: AuditDetail }) {
    const { t } = useTranslation();
    const { open } = sorted(audit);
    return (
        <span className="flex gap-1.5 max-md:hidden">
            {SEVERITIES.map((severity) => {
                const count = open.filter(({ finding }) => finding.severity === severity).length;
                return (
                    count > 0 && (
                        <Badge key={severity} tone={BADGES[severity]}>
                            {t(`audit.sections.${severity}`)} {count}
                        </Badge>
                    )
                );
            })}
        </span>
    );
}

function AgainButton({ documentId }: { documentId: string }) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const again = useMutation(
        trpc.audits.again.mutationOptions({
            onSuccess: () => queryClient.invalidateQueries({ queryKey: trpc.audits.pathKey() }),
            onError: () => toast.error(t("common.tryAgain")),
        }),
    );
    return (
        <Button
            variant="outline"
            className="shrink-0 px-3.5 text-sm tracking-normal"
            disabled={again.isPending}
            onClick={() => again.mutate({ documentId, locale: localeOf(i18n.resolvedLanguage) })}
        >
            {t("audit.again")}
        </Button>
    );
}

function ReportSkeleton() {
    return (
        <Loading className="flex min-h-0 flex-1 gap-5.5">
            <div className="flex flex-1 flex-col gap-5 rounded-panel border border-line p-5.5">
                <Skeleton className="h-7 w-48" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
            </div>
            <div className="hidden w-88 flex-col gap-5 rounded-panel border border-line p-5.5 lg:flex">
                <Skeleton className="h-7 w-32" />
                <Skeleton className="h-64" />
            </div>
        </Loading>
    );
}

function Message({ children, action }: { children: ReactNode; action?: ReactNode }) {
    return (
        <div className="m-auto flex max-w-112 flex-col items-center gap-5">
            <p
                role="alert"
                className="text-center font-display text-[15px] leading-5.5 font-medium text-balance text-muted"
            >
                {children}
            </p>
            {action}
        </div>
    );
}

/** What a document brought in from a file breaks and why, beside the facts it was judged on. It is fixed in the editor. */
export function AuditReportPage({ documentId }: { documentId: string }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const { data, error } = useQuery(trpc.audits.get.queryOptions({ documentId }));
    const { document, status, issues = [], locked } = data ?? {};
    const reading = status === "reading";

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-5.5 max-md:gap-4">
            <BreadcrumbBar
                to="/projects"
                parent={t("projects.title")}
                trail={
                    document
                        ? [
                              {
                                  to: "/projects/$id",
                                  params: { id: document.project.id },
                                  name: document.project.name,
                              },
                              {
                                  to: "/projects/$id/documents/$documentId",
                                  params: { id: document.project.id, documentId },
                                  name: document.title,
                              },
                          ]
                        : []
                }
                actions={
                    document && (
                        <Link
                            to="/projects/$id/documents/$documentId"
                            params={{ id: document.project.id, documentId }}
                            search={issues[0] && !reading && !locked ? { issue: issues[0].id } : {}}
                            className={buttonClass(
                                reading ? "outline" : "primary",
                                "md",
                                "shrink-0 px-3.5 text-sm tracking-normal",
                            )}
                        >
                            {t(issues.length && !reading && !locked ? "audit.fixAll" : "audit.openEditor")}
                        </Link>
                    )
                }
            >
                <h1 className="truncate">{t("audit.title")}</h1>
            </BreadcrumbBar>
            {error && !data ? (
                <Message>
                    {t(error.data?.code === "NOT_FOUND" ? "audit.notFound" : "audit.loadFailed")}
                </Message>
            ) : !data ? (
                <ReportSkeleton />
            ) : reading ? (
                <div className="flex flex-1 items-center justify-center">
                    <Musing about="look" label={t("audit.reading")} />
                </div>
            ) : status === "failed" ? (
                <Message action={!locked && <AgainButton documentId={documentId} />}>
                    {t("audit.readingFailed")}
                </Message>
            ) : (
                <div className="relative flex min-h-0 flex-1 gap-5.5 max-lg:flex-col max-lg:overflow-y-auto max-md:gap-4">
                    <Card
                        title={
                            data.reviewing && !issues.length
                                ? t("audit.title")
                                : t("audit.toFix", {
                                      count: sorted(data).open.length + sorted(data).found.length,
                                  })
                        }
                        action={
                            <span className="flex items-center gap-3">
                                <Counts audit={data} />
                                {data.report && !locked && <AgainButton documentId={documentId} />}
                            </span>
                        }
                        className="min-h-0 flex-1 max-lg:flex-none"
                    >
                        <Report audit={data} />
                    </Card>
                    {data.report && (
                        <Card title={t("audit.facts.title")} className="min-h-0 max-lg:flex-none lg:w-88">
                            <div className="relative min-h-0 flex-1 overflow-y-auto px-5.5 pb-5.5 max-md:px-4">
                                <FactsForm
                                    key={String(data.confirmed) + JSON.stringify(data.facts)}
                                    audit={data}
                                />
                            </div>
                        </Card>
                    )}
                </div>
            )}
        </div>
    );
}
