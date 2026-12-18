import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@ouvrage/shared";
import en from "./locales/en.json";
import fr from "./locales/fr.json";

export const resources = { en: { translation: en }, fr: { translation: fr } } as const;

declare module "i18next" {
    interface CustomTypeOptions {
        resources: (typeof resources)["en"];
    }
}

void i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources,
        supportedLngs: [...LOCALES],
        fallbackLng: DEFAULT_LOCALE,
        nonExplicitSupportedLngs: true,
        interpolation: { escapeValue: false },
        detection: {
            order: ["localStorage", "navigator"],
            lookupLocalStorage: "locale",
            caches: ["localStorage"],
        },
    });

const syncDocument = (language: string) => {
    document.documentElement.lang = language;
};
syncDocument(i18n.resolvedLanguage ?? DEFAULT_LOCALE);
i18n.on("languageChanged", syncDocument);

/** Takes the language as an argument: the React Compiler memoizes an argument-less call in render. */
export const localeOf = (language: string | undefined): Locale =>
    (LOCALES as readonly string[]).includes(language ?? "") ? (language as Locale) : DEFAULT_LOCALE;

export { i18n };
