import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import {
    auditField,
    type AuditFieldId,
    type AuditReason,
    type AuditSeverity,
    type AuditSummary,
} from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { Icon, type IconName } from "@ouvrage/ui/icon";
import { Badge } from "@ouvrage/ui/table";

/** What can be audited: a document with text, not a picture or a spreadsheet. */
export const AUDITABLE_FILES = [".pdf", ".docx", ".md", ".txt"];

const fieldName = (t: TFunction, field: AuditFieldId) => t(`audit.fields.${field}`);

/** A value of a field in its unit: "20 %", "45 days". */
function valueText(t: TFunction, locale: string | undefined, field: AuditFieldId, value: number | string) {
    const shown = typeof value === "number" ? new Intl.NumberFormat(locale).format(value) : value;
    return t(`audit.units.${auditField(field).type}`, { value: shown });
}

/** One reason a rule is broken, as a sentence. */
export function reasonText(t: TFunction, locale: string | undefined, reason: AuditReason): string {
    const number = new Intl.NumberFormat(locale);
    const list = new Intl.ListFormat(locale, { type: "conjunction" });
    switch (reason.type) {
        case "missing":
        case "blank":
            return t(`audit.reasons.${reason.type}`, { field: fieldName(t, reason.field) });
        case "above":
        case "below":
            return t(`audit.reasons.${reason.type}`, {
                field: fieldName(t, reason.field),
                value: valueText(t, locale, reason.field, reason.value),
                limit: valueText(t, locale, reason.field, reason.limit),
            });
        case "differs":
            return t(reason.lot ? "audit.reasons.differsLot" : "audit.reasons.differs", {
                field: fieldName(t, reason.field),
                lot: reason.lot,
                values: list.format(
                    reason.values.map((value) =>
                        valueText(
                            t,
                            locale,
                            reason.field,
                            Number.isNaN(Number(value)) ? value : Number(value),
                        ),
                    ),
                ),
            });
        case "lacks":
            return t("audit.reasons.lacks", {
                field: fieldName(t, reason.field),
                expected: new Intl.ListFormat(locale, { type: "disjunction" }).format(reason.expected),
            });
        case "repealed":
        case "named":
            return t(`audit.reasons.${reason.type}`, {
                field: fieldName(t, reason.field),
                found: list.format(reason.found),
            });
        case "procedure":
            return t("audit.reasons.procedure", {
                amount: number.format(reason.amount),
                threshold: number.format(reason.threshold),
            });
        case "revision":
            return reason.aboveThreshold
                ? t("audit.reasons.revisionShort", { months: number.format(reason.durationMonths) })
                : t("audit.reasons.revisionThreshold");
    }
}

const SEVERITY_ICONS: Record<AuditSeverity, IconName> = { error: "alert", warning: "alert", info: "info" };
const SEVERITY_COLOURS: Record<AuditSeverity, string> = {
    error: "text-danger",
    warning: "text-waiting",
    info: "text-ink-soft",
};

export function SeverityMark({ severity, className }: { severity: AuditSeverity; className?: string }) {
    const { t } = useTranslation();
    return (
        <span className={cn("flex shrink-0 items-center", SEVERITY_COLOURS[severity], className)}>
            <Icon name={SEVERITY_ICONS[severity]} className="size-4.5" />
            <span className="sr-only">{t(`audit.severities.${severity}`)}</span>
        </span>
    );
}

/** What an audit found, as badges: errors and warnings, or that it is clean; reading or unread otherwise. */
export function AuditResult({ audit }: { audit: Pick<AuditSummary, "status" | "counts"> }) {
    const { t } = useTranslation();
    if (audit.status === "reading")
        return (
            <Badge tone="waiting" dot>
                {t("audit.statuses.reading")}
            </Badge>
        );
    if (audit.status === "failed" || !audit.counts)
        return (
            <Badge tone="negative" dot>
                {t("audit.statuses.failed")}
            </Badge>
        );
    const { error, warning } = audit.counts;
    if (!error && !warning)
        return (
            <Badge tone="positive" dot>
                {t("audit.counts.clean")}
            </Badge>
        );
    return (
        <span className="flex flex-wrap gap-1.5">
            {error > 0 && <Badge tone="negative">{t("audit.counts.error", { count: error })}</Badge>}
            {warning > 0 && <Badge tone="waiting">{t("audit.counts.warning", { count: warning })}</Badge>}
        </span>
    );
}
