import { useTranslation } from "react-i18next";
import { LOCALES } from "@ouvrage/shared";
import { Select, SelectContent, SelectIconTrigger, SelectItem, SelectItemIcon } from "@ouvrage/ui/select";
import { localeOf } from "@/i18n";

export function LanguageSwitch() {
    const { t, i18n } = useTranslation();
    return (
        <Select
            value={localeOf(i18n.resolvedLanguage)}
            onValueChange={(value) => value && void i18n.changeLanguage(value)}
        >
            <SelectIconTrigger aria-label={t("nav.language")} title={t("nav.language")} />
            <SelectContent align="end" sideOffset={6}>
                {LOCALES.map((locale) => (
                    <SelectItem key={locale} value={locale} lang={locale}>
                        <SelectItemIcon className="font-display text-help font-semibold">
                            {locale.toUpperCase()}
                        </SelectItemIcon>
                        {t(`language.${locale}`)}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
