import { useTranslation } from "react-i18next";
import { PROJECT_STATUSES, type ProjectStatus } from "@ouvrage/shared";
import { FilterTab, FilterTabs } from "@ouvrage/ui/filter-tabs";

/** Picks the projects of one status, or all of `statuses`; the counts are skeletons until known. */
export function StatusFilter({
    statuses = PROJECT_STATUSES,
    status,
    counts,
    onStatusChange,
    className,
    tabClassName,
}: {
    statuses?: readonly ProjectStatus[];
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
                count={counts ? statuses.reduce((sum, item) => sum + counts[item], 0) : null}
                className={tabClassName}
            >
                {t("projects.all")}
            </FilterTab>
            {statuses.map((item) => (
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
