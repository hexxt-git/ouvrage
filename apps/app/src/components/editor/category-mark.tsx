import { useTranslation } from "react-i18next";
import type { ReviewCategory } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";

const LOOKS: Record<ReviewCategory, string> = {
    ambiguity: "bg-issue-ambiguity mask-ambiguity",
    missing: "bg-issue-missing mask-missing",
    repetition: "bg-issue-repetition mask-repetition",
    contradiction: "bg-issue-contradiction mask-contradiction",
    compliance: "bg-issue-compliance mask-compliance",
};

export const CATEGORY_TEXT: Record<ReviewCategory, string> = {
    ambiguity: "text-issue-ambiguity",
    missing: "text-issue-missing",
    repetition: "text-issue-repetition",
    contradiction: "text-issue-contradiction",
    compliance: "text-issue-compliance",
};

/** The category in words and in its colour, for who doesn't know what the line in the text means. */
export function CategoryName({ category }: { category: ReviewCategory }) {
    const { t } = useTranslation();
    return (
        <span
            className={cn(
                "flex items-center gap-1.5 text-[13px] leading-5 font-semibold",
                CATEGORY_TEXT[category],
            )}
        >
            <CategoryMark category={category} />
            {t(`editor.categories.${category}`)}
            <span className="font-medium text-muted">{t(`editor.categoryHints.${category}`)}</span>
        </span>
    );
}

/** A piece of the line the category's passages have in the text. Decorative: its name goes beside it. */
export const CategoryMark = ({ category }: { category: ReviewCategory }) => (
    <span aria-hidden="true" className={cn("h-2.5 w-4 shrink-0", LOOKS[category])} />
);
