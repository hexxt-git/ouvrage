import type { Decorator, Preview } from "@storybook/react-vite";
import { useEffect } from "react";
import { ThemeProvider, useTheme } from "next-themes";
import { cn } from "@ouvrage/ui/cn";
import { PersonCard } from "@ouvrage/ui/person-card";
import { AppToaster } from "../src/components/shell/app-toaster";
import { i18n } from "../src/i18n";
import { installFakeAuth } from "./fake-auth";
import "../src/index.css";

installFakeAuth();

/** The toolbar sets both; a story's own pickers can still change them until the toolbar is used again. */
function ToolbarPreferences({ theme, locale }: { theme: string; locale: string }) {
    const { setTheme } = useTheme();
    useEffect(() => setTheme(theme), [setTheme, theme]);
    useEffect(() => void i18n.changeLanguage(locale), [locale]);
    return null;
}

/** Stories sit on the white surface; a page paints itself, so it sets `bare`. */
const withPreferences: Decorator = (Story, { globals, parameters }) => (
    <ThemeProvider
        attribute="class"
        defaultTheme="light"
        enableSystem
        storageKey="storybook-theme"
        scriptProps={{ type: "application/json" }}
    >
        <ToolbarPreferences theme={globals.theme} locale={globals.locale} />
        <div className={cn("min-h-dvh text-ink", !parameters.bare && "bg-surface p-8")}>
            <Story />
        </div>
        <AppToaster />
        <PersonCard />
    </ThemeProvider>
);

const preview: Preview = {
    decorators: [withPreferences],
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
        options: {
            storySort: {
                order: [
                    "Foundations",
                    ["Colours", "Typography", "Icons"],
                    "Components",
                    "App",
                    "Pages",
                    [
                        "Signed out",
                        "Invitation",
                        "Onboarding",
                        "Overview",
                        "Projects",
                        "New document",
                        "Document",
                        "Knowledge base",
                        "Team",
                        "Logs",
                    ],
                ],
            },
        },
    },
};

export default preview;
