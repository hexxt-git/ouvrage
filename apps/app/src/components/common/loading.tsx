import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

/** Holds skeletons, and tells screen readers that something is loading. */
export function Loading({ className, children }: { className?: string; children: ReactNode }) {
    const { t } = useTranslation();
    return (
        <div aria-busy="true" className={className}>
            <span className="sr-only">{t("common.loading")}</span>
            {children}
        </div>
    );
}
