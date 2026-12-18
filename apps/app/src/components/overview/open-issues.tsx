import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { REVIEW_CATEGORIES, type Issue, type ReviewCategory } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";
import { FilterTab, FilterTabs } from "@ouvrage/ui/filter-tabs";
import { Icon } from "@ouvrage/ui/icon";
import { Avatar } from "@ouvrage/ui/table";
import { CardEmpty, CardList, CardListSkeleton, filterTabClass } from "@/components/common/card";

const FILLS: Record<ReviewCategory, string> = {
    ambiguity: "bg-chart-1",
    missing: "bg-chart-2",
    repetition: "bg-chart-3",
    contradiction: "bg-issue-contradiction",
};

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
            category !== "contradiction" ||
            category === shown ||
            issues?.some((issue) => issue.category === category),
    );
    const found = shown ? issues?.filter(({ category }) => category === shown) : issues;
    if (issues?.length === 0) return <CardEmpty>{t("overview.noIssues")}</CardEmpty>;
    return (
        <>
            <FilterTabs
                aria-label={t("overview.filterIssues")}
                className="gap-2 px-5.5 py-4"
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
                        <span aria-hidden="true" className={cn("size-2.5 rounded-xs", FILLS[category])} />
                        {t(`overview.categories.${category}`)}
                    </FilterTab>
                ))}
            </FilterTabs>
            {!found ? (
                <CardListSkeleton />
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

function IssueRow({ issue }: { issue: Issue }) {
    const { t } = useTranslation();
    const { category, summary, document, section, project, owner } = issue;
    return (
        <Link
            to="/projects/$id"
            params={{ id: project.id }}
            className="flex items-center gap-3.5 px-5.5 py-3.5 transition-colors outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
            <span
                aria-hidden="true"
                className={cn(
                    "h-10 w-1.5 shrink-0 animate-grow-up rounded-xs motion-reduce:animate-none",
                    FILLS[category],
                )}
            />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="sr-only">{t(`overview.categories.${category}`)}</span>
                <span className="truncate text-[15px] leading-5 font-semibold text-ink" title={summary}>
                    {summary}
                </span>
                <span className="truncate text-sm font-medium text-muted">
                    {document.title}, {section} · {project.name}
                </span>
            </span>
            <span>
                <span className="sr-only">{owner.name}</span>
                <Avatar {...owner} className="size-8 text-[11px]" />
            </span>
            <Icon name="chevron-down" className="-rotate-90 text-muted rtl:rotate-90" />
        </Link>
    );
}
