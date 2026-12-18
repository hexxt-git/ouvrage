import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { LOG_ACTIONS, LOG_MODULES } from "@ouvrage/shared";
import { i18n } from "@/i18n";
import { sampleLogPage } from "@/test/logs";
import { testTrpc } from "@/test/trpc";
import { LogsTable } from "./logs-table";
import type { LogsView } from "./logs-view";

const agent = createAgent();
const ROW_HEIGHT = 48;

// jsdom lays nothing out: without sizes the virtualizer has no viewport to fill.
beforeEach(() => {
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(600);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(ROW_HEIGHT);
});
afterEach(() => vi.restoreAllMocks());

function Logs() {
    const [view, setView] = useState<LogsView>({});
    return <LogsTable view={view} onViewChange={setView} />;
}

const renderLogs = () => render(<Logs />, { wrapper: testTrpc({ "logs.list": sampleLogPage }).wrapper });
const rows = () => [...document.querySelectorAll<HTMLElement>("tr[data-index]")];
const scrollTo = (top: number) => {
    const scroller = screen.getByRole("table").parentElement!;
    scroller.scrollTop = top;
    fireEvent.scroll(scroller);
};

test("every action and module is worded in both languages", () => {
    for (const lng of ["en", "fr"]) {
        const exists = (key: string) => i18n.exists(key, { lng, fallbackLng: [] });
        for (const action of LOG_ACTIONS)
            expect(exists(`logs.actions.${action}`), `${lng} ${action}`).toBe(true);
        for (const module of LOG_MODULES)
            expect(exists(`logs.modules.${module}`), `${lng} ${module}`).toBe(true);
    }
});

test("keeps only the rows in view in the page, and loads more near the end", async () => {
    renderLogs();
    await screen.findByText("Showing 50 of 5,000 entries");
    expect(rows().length).toBeGreaterThan(5);
    expect(rows().length).toBeLessThan(30);
    expect(rows()[0]!.dataset.index).toBe("0");

    scrollTo(40 * ROW_HEIGHT);
    await screen.findByText("Showing 100 of 5,000 entries");
    expect(Number(rows()[0]!.dataset.index)).toBeGreaterThan(20);
    expect(rows().length).toBeLessThan(30);
});

test("an agent can search, and the module filter narrows the log", async () => {
    renderLogs();
    await screen.findByText("Showing 50 of 5,000 entries");
    for (const entry of agent.snapshot().filter((item) => !item.offPage))
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();

    const result = await agent.act({
        steps: [{ ref: "Search by person or item", action: "setValue", args: ["amina"] }],
    });
    expect(result.ok, result.error?.message).toBe(true);
    await waitFor(() => {
        expect(rows().length).toBeGreaterThan(0);
        for (const row of rows()) expect(row.textContent).toContain("Amina Haddad");
    });

    await userEvent.click(screen.getByRole("combobox", { name: "Filter by module" }));
    await userEvent.click(await screen.findByRole("option", { name: "Workspace" }));
    await waitFor(() => {
        expect(rows().length).toBeGreaterThan(0);
        for (const row of rows()) expect(row.textContent).toMatch(/the (workspace|demo)/);
    });

    await userEvent.type(screen.getByRole("searchbox"), " nobody");
    expect(await screen.findByText("Nothing matches these filters.")).toBeTruthy();
});
