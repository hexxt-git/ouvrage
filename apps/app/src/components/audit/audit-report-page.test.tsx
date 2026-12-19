import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test } from "vitest";
import { AUDIT_RULE_IDS } from "@ouvrage/shared";
import { i18n } from "@/i18n";
import { AppToaster } from "@/components/shell/app-toaster";
import { sampleAudit } from "@/test/audits";
import { withApp } from "@/test/stories";
import { AuditReportPage } from "./audit-report-page";

const agent = createAgent();

const show = (handlers = {}) =>
    render(
        withApp("/audit/audit_1", handlers)(
            () => (
                <>
                    <AuditReportPage id="audit_1" />
                    <AppToaster />
                </>
            ),
            {} as never,
        ),
    );

const section = (name: RegExp) => screen.getByRole("heading", { name }).closest("section")!;

test("every rule and field is worded in both languages", () => {
    for (const lng of ["en", "fr"]) {
        const exists = (key: string) => i18n.exists(key, { lng, fallbackLng: [] });
        for (const rule of AUDIT_RULE_IDS)
            for (const part of ["title", "why"])
                expect(exists(`audit.rules.${rule}.${part}`), `${lng} ${rule}`).toBe(true);
    }
});

test("errors come first with their reasons, the passage they are about and their sources", async () => {
    show();
    const errors = await waitFor(() => section(/^Errors/));
    // A consultation for 14 million DA of supplies is above the 12 million threshold.
    expect(within(errors).getByText("Procedure and amount")).toBeTruthy();
    expect(
        within(errors).getByText(/A consultation for 14,000,000 DA, above the 12,000,000 DA threshold/),
    ).toBeTruthy();
    // A blank to fill in is quoted where it stands.
    expect(within(errors).getByText("Left blank to fill in: Acceptance conditions.")).toBeTruthy();
    expect(within(errors).getByText("Réception : ……………")).toBeTruthy();
    expect(within(errors).getAllByText("Law").length).toBeGreaterThan(0);
    expect(await within(errors).findAllByRole("link", { name: /Entry procurement\// })).not.toHaveLength(0);

    const warnings = section(/^Warnings/);
    expect(within(warnings).getByText("Advance: 20 %, above the 15 % allowed.")).toBeTruthy();
    expect(
        within(warnings).getByText("Execution period is given differently: 60 days and 90 days."),
    ).toBeTruthy();
    expect(within(section(/^To confirm/)).getByText("Personal data clause")).toBeTruthy();
    expect(within(section(/^Passed/)).getByText("Late penalties")).toBeTruthy();
    expect(screen.getByText(/rest on facts the AI proposed/)).toBeTruthy();
});

test("every control has a name; confirming changed facts redoes the report", async () => {
    show();
    await waitFor(() => section(/^Errors/));
    for (const entry of agent.snapshot())
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
    expect(screen.getByText("Read in: “Le montant estimé est de 14 000 000 DA TTC.”")).toBeTruthy();

    const amount = screen.getByRole("spinbutton", { name: "Estimated amount (DA, all taxes)" });
    await userEvent.clear(amount);
    await userEvent.type(amount, "9000000");
    expect((amount as HTMLInputElement).value).toBe("9000000");
    await userEvent.click(screen.getByRole("button", { name: "Confirm the facts" }));
    expect(await screen.findByText("Facts confirmed: the report follows them.")).toBeTruthy();
    // Below the threshold now, the procedure rule holds.
    await waitFor(() => expect(within(section(/^Errors/)).queryByText("Procedure and amount")).toBeNull());
    expect(within(section(/^Passed/)).getByText("Procedure and amount")).toBeTruthy();
    expect(screen.queryByText(/rest on facts the AI proposed/)).toBeNull();
    expect(screen.getByText(/^Confirmed\./)).toBeTruthy();
}, 20_000);

test("a document being read shows the AI at work; one that couldn't be read says what to do", async () => {
    const { unmount } = show({
        "audits.get": () => sampleAudit({ status: "reading", report: null, counts: null }),
    });
    expect(await screen.findByText("Reading the document and finding what each rule needs")).toBeTruthy();
    unmount();
    show({ "audits.get": () => sampleAudit({ status: "failed", report: null, counts: null }) });
    expect(await screen.findByText(/This file couldn't be read/)).toBeTruthy();
});

test("a clean document says every rule that applies holds; someone who can't remove it has no menu", async () => {
    show({
        "audits.get": () => {
            const audit = sampleAudit({ canRemove: false });
            return {
                ...audit,
                report: { ...audit.report!, findings: [], counts: { error: 0, warning: 0, info: 0 } },
            };
        },
    });
    expect(await screen.findByText("No error or warning: every rule that applies holds.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Audit actions" })).toBeNull();
});

test("an audit that doesn't exist says so", async () => {
    show({
        "audits.get": () => {
            throw Object.assign(new Error("NOT_FOUND"), { data: { code: "NOT_FOUND" } });
        },
    });
    expect(await screen.findByRole("alert")).toBeTruthy();
});
