import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell } from "@/components/shell/app-shell";
import { sampleAudit } from "@/test/audits";
import { LOADING, ME, withApp } from "@/test/stories";
import { AuditReportPage } from "./audit-report-page";

const PATH = "/projects/sahara/documents/audited/audit";

const meta: Meta = {
    title: "Pages/Audit",
    parameters: { bare: true },
    render: () => (
        <AppShell me={ME}>
            <AuditReportPage documentId="audited" />
        </AppShell>
    ),
};
export default meta;

export const Report: StoryObj = { decorators: [withApp(PATH)] };
export const Reading: StoryObj = {
    decorators: [
        withApp(PATH, { "audits.get": () => sampleAudit({ status: "reading", report: null, issues: [] }) }),
    ],
};
/** The rules aren't about this kind of document. */
export const OnlyReviewed: StoryObj = {
    decorators: [
        withApp(PATH, {
            "audits.get": () => {
                const { issues } = sampleAudit();
                return sampleAudit({
                    status: null,
                    report: null,
                    issues: issues.filter(({ rule }) => !rule),
                });
            },
        }),
    ],
};
export const Failed: StoryObj = {
    decorators: [
        withApp(PATH, { "audits.get": () => sampleAudit({ status: "failed", report: null, issues: [] }) }),
    ],
};
export const ReportLoading: StoryObj = { decorators: [withApp(PATH, LOADING)] };
