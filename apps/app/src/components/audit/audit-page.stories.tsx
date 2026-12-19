import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell } from "@/components/shell/app-shell";
import { sampleAudit } from "@/test/audits";
import { LOADING, ME, withApp } from "@/test/stories";
import { AuditPage } from "./audit-page";
import { AuditReportPage } from "./audit-report-page";

function List() {
    return (
        <AppShell me={ME}>
            <AuditPage />
        </AppShell>
    );
}

function Report() {
    return (
        <AppShell me={ME}>
            <AuditReportPage id="audit_1" />
        </AppShell>
    );
}

const meta: Meta = { title: "Pages/Audit", parameters: { bare: true } };
export default meta;

export const Audits: StoryObj = { render: () => <List />, decorators: [withApp("/audit")] };
export const AuditsLoading: StoryObj = { render: () => <List />, decorators: [withApp("/audit", LOADING)] };
export const AuditReport: StoryObj = { render: () => <Report />, decorators: [withApp("/audit/audit_1")] };
export const AuditReading: StoryObj = {
    render: () => <Report />,
    decorators: [
        withApp("/audit/audit_1", {
            "audits.get": () => sampleAudit({ status: "reading", report: null, counts: null }),
        }),
    ],
};
export const AuditReportLoading: StoryObj = {
    render: () => <Report />,
    decorators: [withApp("/audit/audit_1", LOADING)],
};
