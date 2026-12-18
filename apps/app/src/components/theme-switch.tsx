import { useTheme } from "next-themes";
import { useTranslation } from "react-i18next";
import { SegmentedControl, SegmentedControlItem } from "@ouvrage/ui/segmented-control";

const THEMES = ["light", "dark", "system"] as const;

export function ThemeSwitch() {
    const { t } = useTranslation();
    const { theme, setTheme } = useTheme();
    return (
        <SegmentedControl
            aria-label={t("nav.theme")}
            value={theme ?? "system"}
            onValueChange={(value) => value && setTheme(value)}
        >
            {THEMES.map((value) => (
                <SegmentedControlItem key={value} value={value}>
                    {t(`theme.${value}`)}
                </SegmentedControlItem>
            ))}
        </SegmentedControl>
    );
}
