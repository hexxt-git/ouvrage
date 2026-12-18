import { useTranslation } from "react-i18next";
import type { Issue } from "@ouvrage/shared";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ouvrage/ui/tabs";
import { Card, CardEmpty, CardLink } from "@/components/common/card";
import { OpenIssues } from "./open-issues";
import { useOverviewView, type OverviewList } from "./overview-view";
import { RecentDocuments } from "./recent-documents";
import { RunningProjects } from "./running-projects";

const panelClass = "flex min-h-0 flex-1 flex-col";

/** The open issues, the running projects and the recent documents, a tab each. */
export function WorkCard({
    issues,
    failed,
}: {
    /** Undefined while they load. */
    issues: Issue[] | undefined;
    failed: boolean;
}) {
    const { t } = useTranslation();
    const view = useOverviewView();
    return (
        <Card>
            <Tabs
                value={view.list}
                onValueChange={(value) => useOverviewView.setState({ list: value as OverviewList })}
                className="flex min-h-0 flex-1 flex-col"
            >
                <TabsList
                    aria-label={t("overview.show")}
                    end={
                        <CardLink to="/projects" className="@max-[41rem]:hidden">
                            {t("overview.viewProjects")}
                        </CardLink>
                    }
                >
                    <TabsTab value="issues">{t("overview.lists.issues")}</TabsTab>
                    <TabsTab value="projects">{t("overview.lists.projects")}</TabsTab>
                    <TabsTab value="documents">{t("overview.lists.documents")}</TabsTab>
                </TabsList>
                <TabsPanel value="issues" className={panelClass}>
                    {failed ? (
                        <CardEmpty>{t("overview.failed")}</CardEmpty>
                    ) : (
                        <OpenIssues
                            issues={issues}
                            category={view.issues}
                            onCategoryChange={(category) => useOverviewView.setState({ issues: category })}
                        />
                    )}
                </TabsPanel>
                <TabsPanel value="projects" className={panelClass}>
                    <RunningProjects
                        status={view.projects}
                        onStatusChange={(status) => useOverviewView.setState({ projects: status })}
                    />
                </TabsPanel>
                <TabsPanel value="documents" className={panelClass}>
                    <RecentDocuments
                        status={view.documents}
                        onStatusChange={(documents) => useOverviewView.setState({ documents })}
                    />
                </TabsPanel>
            </Tabs>
        </Card>
    );
}
