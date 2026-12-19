import { render, screen, waitFor, within } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test } from "vitest";
import { LOADING, withApp } from "@/test/stories";
import { AuditPage } from "./audit-page";

const agent = createAgent();

const show = (handlers = {}) => render(withApp("/audit", handlers)(() => <AuditPage />, {} as never));

const rows = () =>
    within(screen.getByRole("table", { name: "Audits" }))
        .getAllByRole("row")
        .slice(1);

test("every control has a name, and each audit says what it found and links to its report", async () => {
    show();
    await screen.findByRole("link", { name: "Fourniture de mobilier scolaire" });
    for (const entry of agent.snapshot())
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
    expect(rows()).toHaveLength(4);
    const [reading, found, clean, failed] = rows();
    expect(within(reading!).getByText("Reading")).toBeTruthy();
    // A file not read yet is named by its file.
    expect(within(reading!).getByRole("link").textContent).toBe("CDC-reseau.docx");
    expect(within(found!).getByText(/errors?$/)).toBeTruthy();
    expect(within(found!).getByText(/Facts to confirm/)).toBeTruthy();
    expect(within(found!).getByRole("link").getAttribute("href")).toBe("/audit/audit_1");
    expect(within(clean!).getByText("Nothing found")).toBeTruthy();
    expect(within(clean!).getByText(/Facts confirmed/)).toBeTruthy();
    expect(within(failed!).getByText("Couldn't be read")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Audit a document" })).toBeTruthy();
});

test("an empty workspace says how to start, and a failed list says so", async () => {
    show({ "audits.list": () => ({ audits: [], next: null }) });
    expect(await screen.findByText(/No audit yet/)).toBeTruthy();
});

test("a list that can't be loaded says so", async () => {
    show({
        "audits.list": () => {
            throw new Error("down");
        },
    });
    expect(await screen.findByText("The audits couldn't be loaded.")).toBeTruthy();
});

test("while it loads, the table is busy with skeleton rows", async () => {
    show(LOADING);
    await waitFor(() =>
        expect(screen.getByRole("table", { name: "Audits" }).getAttribute("aria-busy")).toBe("true"),
    );
});
