import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test } from "vitest";
import { AppToaster } from "@/components/shell/app-toaster";
import { sampleAudit } from "@/test/audits";
import { withApp } from "@/test/stories";
import { AuditReportPage } from "./audit-report-page";

const agent = createAgent();

const show = (handlers = {}) =>
    render(
        withApp("/projects/sahara/documents/audited/audit", handlers)(
            () => (
                <>
                    <AuditReportPage documentId="audited" />
                    <AppToaster />
                </>
            ),
            {} as never,
        ),
    );

const section = (name: RegExp) =>
    screen.getAllByRole("heading", { name, level: 2 }).at(-1)!.closest("section")!;
const errors = () => waitFor(() => section(/^Errors/));

test("errors come first with their reasons and passage, and each opens its issue in the editor", async () => {
    show();
    const found = await errors();
    // A consultation for 14 million DA of supplies is above the 12 million threshold.
    expect(within(found).getByText("Procedure and amount")).toBeTruthy();
    expect(
        within(found).getByText(/A consultation for 14,000,000 DA, above the 12,000,000 DA threshold/),
    ).toBeTruthy();
    expect(within(found).getByText("Left blank to fill in: Acceptance conditions.")).toBeTruthy();
    expect(within(found).getByText("Réception : ……………")).toBeTruthy();
    expect(await within(found).findAllByRole("link", { name: /Entry procurement\// })).not.toHaveLength(0);
    const [fix] = within(found).getAllByRole("link", { name: /^Fix: / });
    expect(fix!.getAttribute("href")).toMatch(/\/projects\/sahara\/documents\/audited\?issue=issue_LEG-/);

    expect(within(section(/^Warnings/)).getByText("Advance: 20 %, above the 15 % allowed.")).toBeTruthy();
    expect(within(section(/^In the text/)).getByText("« Solides » ne se vérifie pas")).toBeTruthy();
    expect(within(section(/^To confirm/)).getByText("Personal data clause")).toBeTruthy();
    expect(within(section(/^Passed/)).getByText("Late penalties")).toBeTruthy();
});

test("what was fixed in the editor is settled here", async () => {
    const { issues } = sampleAudit();
    show({
        "audits.get": () => sampleAudit({ issues: issues.filter(({ rule }) => rule !== "LEG-022") }),
    });
    expect(within(await errors()).queryByText("Procedure and amount")).toBeNull();
    expect(within(section(/^Settled/)).getByText("Procedure and amount")).toBeTruthy();
});

test("every control has a name; confirming changed facts redoes the report", async () => {
    show();
    await errors();
    for (const entry of agent.snapshot())
        expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
    const amount = screen.getByRole("spinbutton", { name: "Estimated amount (DA, all taxes)" });
    await userEvent.clear(amount);
    await userEvent.type(amount, "9000000");
    await userEvent.click(screen.getByRole("button", { name: "Confirm the facts" }));
    expect(await screen.findByText("Facts confirmed: the report follows them.")).toBeTruthy();
    await waitFor(() => expect(within(section(/^Errors/)).queryByText("Procedure and amount")).toBeNull());
    expect(within(section(/^Passed/)).getByText("Procedure and amount")).toBeTruthy();
}, 20_000);

test("while it is read the AI is at work; after a failure it can be asked again", async () => {
    let status: "failed" | "reading" = "failed";
    show({
        "audits.get": () => sampleAudit({ status, report: null, issues: [] }),
        "audits.again": () => void (status = "reading"),
    });
    await userEvent.click(await screen.findByRole("button", { name: "Audit again" }));
    expect(await screen.findByText("Reading the document and finding what each rule needs")).toBeTruthy();
});

test("a document the rules aren't about shows what the review found, without facts", async () => {
    const { issues } = sampleAudit();
    show({
        "audits.get": () =>
            sampleAudit({ status: null, report: null, issues: issues.filter(({ rule }) => !rule) }),
    });
    expect(await screen.findByText("« Solides » ne se vérifie pas")).toBeTruthy();
    expect(screen.queryByText("The purchase")).toBeNull();
});

test("a document that doesn't exist says so", async () => {
    show({
        "audits.get": () => {
            throw Object.assign(new Error("NOT_FOUND"), { data: { code: "NOT_FOUND" } });
        },
    });
    expect(await screen.findByRole("alert")).toBeTruthy();
});
