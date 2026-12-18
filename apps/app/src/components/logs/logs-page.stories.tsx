import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useTranslation } from "react-i18next";
import { AppShell } from "@/components/shell/app-shell";
import { PageHeader } from "@/components/shell/page-header";
import { LOADING, ME, withApp } from "@/test/stories";
import { LogsTable } from "./logs-table";
import type { LogsView } from "./logs-view";

function LogsPage() {
    const { t } = useTranslation();
    const [view, setView] = useState<LogsView>({});
    return (
        <AppShell me={ME}>
            <PageHeader title={t("logs.title")} subtitle={t("logs.subtitle")} />
            <LogsTable view={view} onViewChange={setView} />
        </AppShell>
    );
}

const meta: Meta<typeof LogsPage> = {
    title: "Pages/Logs",
    component: LogsPage,
    parameters: { bare: true },
};
export default meta;

export const Default: StoryObj<typeof LogsPage> = { name: "Logs", decorators: [withApp("/logs")] };
export const Loading: StoryObj<typeof LogsPage> = { decorators: [withApp("/logs", LOADING)] };
