import { useTranslation } from "react-i18next";
import { REVIEW_CATEGORIES, type Issue, type ReviewCategory } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { FilterTab, FilterTabs } from "@ouvrage/ui/filter-tabs";
import { CardEmpty, CardList, CardListSkeleton, filterTabClass } from "@/components/common/card";
import { ISSUE_FILLS, IssueRow } from "@/components/common/issue-row";

/** What the AI review found and is still open, by category; each one leads to its project. */
export function OpenIssues({
    issues,
    category: shown,
    onCategoryChange,
}: {
    /** Undefined while they load. */
    issues: Issue[] | undefined;
    category: ReviewCategory | undefined;
    onCategoryChange: (category: ReviewCategory | undefined) => void;
}) {
    const { t } = useTranslation();
    const categories = REVIEW_CATEGORIES.filter(
        (category) =>
            (category !== "contradiction" && category !== "compliance") ||
            category === shown ||
            issues?.some((issue) => issue.category === category),
    );
    const found = shown ? issues?.filter(({ category }) => category === shown) : issues;
    if (issues?.length === 0) return <CardEmpty>{t("overview.noIssues")}</CardEmpty>;
    return (
        <>
            <FilterTabs
                aria-label={t("overview.filterIssues")}
                className="gap-2 px-5.5 py-4 max-md:px-4 max-md:py-3"
                value={shown ?? "all"}
                onValueChange={(value) =>
                    value && onCategoryChange(value === "all" ? undefined : (value as ReviewCategory))
                }
            >
                <FilterTab value="all" count={issues ? issues.length : null} className={filterTabClass}>
                    {t("projects.all")}
                </FilterTab>
                {categories.map((category) => (
                    <FilterTab
                        key={category}
                        value={category}
                        count={issues ? issues.filter((issue) => issue.category === category).length : null}
                        className={filterTabClass}
                    >
                        <span
                            aria-hidden="true"
                            className={cn("size-2.5 rounded-xs", ISSUE_FILLS[category])}
                        />
                        {t(`overview.categories.${category}`)}
                    </FilterTab>
                ))}
            </FilterTabs>
            {!found ? (
                <CardListSkeleton lead="issue" />
            ) : found.length ? (
                <CardList>
                    {found.map((issue) => (
                        <li key={issue.id} className="border-b border-table-line last:border-b-0">
                            <IssueRow issue={issue} />
                        </li>
                    ))}
                </CardList>
            ) : (
                <CardEmpty>{t("overview.noIssues")}</CardEmpty>
            )}
        </>
    );
}
