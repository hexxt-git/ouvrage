import { useTranslation } from "react-i18next";
import { PROJECT_STATUSES, type ProjectStatus } from "@ouvrage/shared";
import { FilterTab, FilterTabs } from "@ouvrage/ui/filter-tabs";

/** Picks the projects of one status, or all; the counts are skeletons until known. */
export function StatusFilter({
    status,
    counts,
    onStatusChange,
    className,
    tabClassName,
}: {
    status: ProjectStatus | undefined;
    counts: Record<ProjectStatus, number> | undefined;
    onStatusChange: (status: ProjectStatus | undefined) => void;
    className?: string;
    tabClassName?: string;
}) {
    const { t } = useTranslation();
    return (
        <FilterTabs
            aria-label={t("projects.filter")}
            className={className}
            value={status ?? "all"}
            onValueChange={(value) =>
                value && onStatusChange(value === "all" ? undefined : (value as ProjectStatus))
            }
        >
            <FilterTab
                value="all"
                count={counts ? Object.values(counts).reduce((sum, count) => sum + count, 0) : null}
                className={tabClassName}
            >
                {t("projects.all")}
            </FilterTab>
            {PROJECT_STATUSES.map((item) => (
                <FilterTab
                    key={item}
                    value={item}
                    count={counts ? counts[item] : null}
                    className={tabClassName}
                >
                    {t(`projects.tabs.${item}`)}
                </FilterTab>
            ))}
        </FilterTabs>
    );
}
