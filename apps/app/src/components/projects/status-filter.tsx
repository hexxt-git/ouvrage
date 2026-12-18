import { useTranslation } from "react-i18next";
import { PROJECT_STATUSES, type ProjectStatus } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { FilterTab, FilterTabs } from "@ouvrage/ui/filter-tabs";
import { Icon } from "@ouvrage/ui/icon";

/**
 * Picks the projects of one status, or all of `statuses`; the counts are skeletons until known. With `archive`, also
 * those put away, apart from the others.
 */
export function StatusFilter({
    statuses = PROJECT_STATUSES,
    status,
    counts,
    onStatusChange,
    archive,
    className,
    tabClassName,
}: {
    statuses?: readonly ProjectStatus[];
    status: ProjectStatus | undefined;
    counts: Record<ProjectStatus, number> | undefined;
    onStatusChange: (status: ProjectStatus | undefined) => void;
    archive?: { shown: boolean; count: number | undefined; onShow: () => void };
    className?: string;
    tabClassName?: string;
}) {
    const { t } = useTranslation();
    return (
        <FilterTabs
            aria-label={t("projects.filter")}
            className={className}
            value={archive?.shown ? "archived" : (status ?? "all")}
            onValueChange={(value) => {
                if (value === "archived") archive?.onShow();
                else if (value) onStatusChange(value === "all" ? undefined : (value as ProjectStatus));
            }}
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
            {archive && (
                <FilterTab
                    value="archived"
                    count={archive.count ?? null}
                    className={cn("sm:ms-auto", tabClassName)}
                >
                    <Icon name="archive" />
                    {t("projects.archived")}
                </FilterTab>
            )}
        </FilterTabs>
    );
}
