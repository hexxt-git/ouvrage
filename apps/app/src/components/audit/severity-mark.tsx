import { useTranslation } from "react-i18next";
import type { AuditSeverity } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { Icon, type IconName } from "@ouvrage/ui/icon";

const ICONS: Record<AuditSeverity, IconName> = { error: "alert", warning: "alert", info: "info" };
const COLOURS: Record<AuditSeverity, string> = {
    error: "text-danger",
    warning: "text-waiting",
    info: "text-ink-soft",
};

export function SeverityMark({ severity, className }: { severity: AuditSeverity; className?: string }) {
    const { t } = useTranslation();
    return (
        <span className={cn("flex shrink-0 items-center", COLOURS[severity], className)}>
            <Icon name={ICONS[severity]} className="size-4.5" />
            <span className="sr-only">{t(`audit.severities.${severity}`)}</span>
        </span>
    );
}
