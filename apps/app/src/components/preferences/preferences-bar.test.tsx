import { render, waitFor } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { ThemeProvider } from "next-themes";
import { afterEach, expect, test } from "vitest";
import { i18n } from "@/i18n";
import { PreferencesBar } from "./preferences-bar";

const agent = createAgent();

afterEach(async () => {
    await i18n.changeLanguage("en");
    localStorage.clear();
});

test("an agent can find both pickers and change the theme and the language", async () => {
    render(
        <ThemeProvider attribute="class" defaultTheme="light" storageKey="theme">
            <PreferencesBar />
        </ThemeProvider>,
    );

    const components = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more");
    for (const entry of components)
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
    const labels = components.map((entry) => entry.label);
    for (const label of ["Theme", "Language"]) expect(labels, `${label} is missing`).toContain(label);

    const result = await agent.act({
        steps: [
            { ref: "Theme", action: "setValue", args: ["Dark"] },
            { ref: "Language", action: "setValue", args: ["Français"] },
        ],
    });
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(true));
    expect(i18n.resolvedLanguage).toBe("fr");
});
