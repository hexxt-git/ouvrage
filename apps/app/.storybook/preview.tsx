import type { Decorator, Preview } from "@storybook/react-vite";
import { useEffect } from "react";
import { i18n } from "../src/i18n";
import "../src/index.css";

const withThemeAndLocale: Decorator = (Story, context) => {
    const { theme, locale } = context.globals;
    useEffect(() => {
        document.documentElement.classList.toggle("dark", theme === "dark");
        void i18n.changeLanguage(locale);
    }, [theme, locale]);
    return (
        <div className="min-h-dvh bg-ground p-6 text-ink">
            <Story />
        </div>
    );
};

const preview: Preview = {
    decorators: [withThemeAndLocale],
    globalTypes: {
        theme: {
            description: "Light and dark must keep the same relationships.",
            toolbar: {
                title: "Theme",
                icon: "circlehollow",
                items: [
                    { value: "light", icon: "sun", title: "Light" },
                    { value: "dark", icon: "moon", title: "Dark" },
                ],
                dynamicTitle: true,
            },
        },
        locale: {
            description: "Language",
            toolbar: {
                title: "Language",
                icon: "globe",
                items: [
                    { value: "en", title: "English" },
                    { value: "fr", title: "Français" },
                ],
                dynamicTitle: true,
            },
        },
    },
    initialGlobals: { theme: "light", locale: "en" },
    parameters: {
        layout: "fullscreen",
        backgrounds: { disable: true },
        controls: { expanded: true },
    },
};

export default preview;
