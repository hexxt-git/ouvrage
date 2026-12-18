import type { ReviewCategory } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";

const LOOKS: Record<ReviewCategory, string> = {
    ambiguity: "bg-issue-ambiguity mask-ambiguity",
    missing: "bg-issue-missing mask-missing",
    repetition: "bg-issue-repetition mask-repetition",
    contradiction: "bg-issue-contradiction mask-contradiction",
};

/** A piece of the line the category's passages have in the text. Decorative: its name goes beside it. */
export const CategoryMark = ({ category }: { category: ReviewCategory }) => (
    <span aria-hidden="true" className={cn("h-2.5 w-4 shrink-0", LOOKS[category])} />
);
