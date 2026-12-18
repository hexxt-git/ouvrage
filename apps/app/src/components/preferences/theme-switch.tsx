import { useTheme } from "next-themes";
import { useTranslation } from "react-i18next";
import { Icon, type IconName } from "@ouvrage/ui/icon";
import { Select, SelectContent, SelectIconTrigger, SelectItem, SelectItemIcon } from "@ouvrage/ui/select";

const THEMES = [
    ["light", "sun"],
    ["dark", "moon"],
    ["system", "monitor"],
] as const satisfies readonly (readonly [string, IconName])[];

export function ThemeSwitch() {
    const { t } = useTranslation();
    const { theme, setTheme } = useTheme();
    return (
        <Select value={theme ?? "light"} onValueChange={(value) => value && setTheme(value)}>
            <SelectIconTrigger aria-label={t("nav.theme")} title={t("nav.theme")} />
            <SelectContent align="end" sideOffset={6}>
                {THEMES.map(([value, icon]) => (
                    <SelectItem key={value} value={value}>
                        <SelectItemIcon>
                            <Icon name={icon} />
                        </SelectItemIcon>
                        {t(`theme.${value}`)}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
