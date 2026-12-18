import { useTranslation } from "react-i18next";
import { LOCALES } from "@ouvrage/shared";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ouvrage/ui/select";
import { localeOf } from "@/i18n";

export function LanguageSelect() {
    const { t, i18n } = useTranslation();
    return (
        <Select
            value={localeOf(i18n.resolvedLanguage)}
            onValueChange={(value) => value && void i18n.changeLanguage(value)}
        >
            <SelectTrigger aria-label={t("nav.language")} className="w-32">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {LOCALES.map((locale) => (
                    <SelectItem key={locale} value={locale}>
                        {t(`language.${locale}`)}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
