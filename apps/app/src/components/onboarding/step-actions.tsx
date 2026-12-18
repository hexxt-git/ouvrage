import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@ouvrage/ui/button";

/** As wide as one of the two columns of choices above; on phones the buttons share the row. */
const WIDTH = "flex-1 sm:w-73.5 sm:flex-none";

/** The row under every step: Back at the start, the way forward at the end, Skip below both, or in Back's place on the first step. */
export function StepActions({
    onBack,
    onSkip,
    children,
}: {
    onBack?: () => void;
    onSkip?: () => void;
    children: ReactNode;
}) {
    const { t } = useTranslation();
    return (
        <div data-enter className="flex flex-wrap items-center justify-between gap-3">
            {onBack && (
                <Button variant="outline" size="lg" className={WIDTH} onClick={onBack}>
                    {t("common.back")}
                </Button>
            )}
            {children}
            {onSkip && (
                <Button
                    variant={onBack ? "ghost" : "outline"}
                    size="lg"
                    className={onBack ? "basis-full" : `-order-1 ${WIDTH}`}
                    onClick={onSkip}
                >
                    {t("common.skip")}
                </Button>
            )}
        </div>
    );
}

export function StepSubmit({ disabled, children }: { disabled?: boolean; children: ReactNode }) {
    return (
        <Button type="submit" size="lg" className={`ms-auto ${WIDTH}`} disabled={disabled}>
            {children}
        </Button>
    );
}
