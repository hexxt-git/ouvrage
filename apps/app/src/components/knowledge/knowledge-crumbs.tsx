import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { BreadcrumbBar } from "@/components/shell/breadcrumb-bar";

/** The way back from a file or a note. */
export function KnowledgeCrumbs({ actions, children }: { actions?: ReactNode; children: ReactNode }) {
    const { t } = useTranslation();
    return (
        <BreadcrumbBar to="/knowledge" parent={t("nav.knowledgeBase")} actions={actions}>
            {children}
        </BreadcrumbBar>
    );
}
