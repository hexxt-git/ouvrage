import { useTranslation } from "react-i18next";
import type { Issue } from "@ouvrage/shared";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ouvrage/ui/tabs";
import { Card, CardEmpty, CardLink } from "@/components/common/card";
import { OpenIssues } from "./open-issues";
import type { OverviewList, OverviewView } from "./overview-view";
import { RecentDocuments } from "./recent-documents";
import { RunningProjects } from "./running-projects";

const panelClass = "flex min-h-0 flex-1 flex-col";

/** The open issues, the running projects and the recent documents, a tab each. */
export function WorkCard({
    issues,
    failed,
    view,
    onViewChange,
}: {
    /** Undefined while they load. */
    issues: Issue[] | undefined;
    failed: boolean;
    view: OverviewView;
    onViewChange: (view: OverviewView) => void;
}) {
    const { t } = useTranslation();
    return (
        <Card>
            <Tabs
                value={view.list ?? "issues"}
                onValueChange={(value) =>
                    onViewChange({ list: value === "issues" ? undefined : (value as OverviewList) })
                }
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
                            onCategoryChange={(category) => onViewChange({ issues: category })}
                        />
                    )}
                </TabsPanel>
                <TabsPanel value="projects" className={panelClass}>
                    <RunningProjects
                        status={view.status}
                        onStatusChange={(status) => onViewChange({ list: "projects", status })}
                    />
                </TabsPanel>
                <TabsPanel value="documents" className={panelClass}>
                    <RecentDocuments
                        status={view.documents}
                        onStatusChange={(documents) => onViewChange({ list: "documents", documents })}
                    />
                </TabsPanel>
            </Tabs>
        </Card>
    );
}
