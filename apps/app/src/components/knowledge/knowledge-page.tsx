import { useState } from "react";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { KNOWLEDGE_AREAS, type KnowledgeArea, type KnowledgeOrigin } from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import { FileInputTrigger } from "@ouvrage/ui/file-input";
import { FilterTab, FilterTabs } from "@ouvrage/ui/filter-tabs";
import { Icon } from "@ouvrage/ui/icon";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ouvrage/ui/tabs";
import { Card, filterTabClass } from "@/components/common/card";
import { SearchInput } from "@/components/common/search-input";
import { PageHeader } from "@/components/shell/page-header";
import { localeOf } from "@/i18n";
import { useTRPC } from "@/trpc";
import { EntryTable } from "./entry-table";
import type { KnowledgeView } from "./knowledge-view";
import { ProjectFilter } from "./project-tags";
import { SourceDrop } from "./source-parts";
import { SourceTable } from "./source-table";
import { useAdding } from "./use-adding";

const panelClass = "flex min-h-0 flex-1 flex-col";

/** What the agent can draw on: the company's files and notes, and the entries that come with Ouvrage. */
export function KnowledgePage({
    view,
    onViewChange,
}: {
    view: KnowledgeView;
    onViewChange: (view: KnowledgeView) => void;
}) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const locale = localeOf(i18n.resolvedLanguage);
    const [typed, setTyped] = useState("");
    const query = typed.trim();
    const { uploading, add } = useAdding(view.project ?? null);
    const sources = useInfiniteQuery(
        trpc.knowledge.sources.infiniteQueryOptions(
            { projectId: view.project },
            { getNextPageParam: (page) => page.next, placeholderData: keepPreviousData },
        ),
    );
    const entries = useInfiniteQuery(
        trpc.knowledge.entries.infiniteQueryOptions(
            { locale, area: view.area },
            { getNextPageParam: (page) => page.next, placeholderData: keepPreviousData },
        ),
    );
    const search = useQuery(
        trpc.knowledge.search.queryOptions(
            { query, locale },
            { enabled: query !== "", placeholderData: keepPreviousData },
        ),
    );
    const found = query ? search.data : undefined;
    const failedSearch = query !== "" && search.isError;

    const inArea = (area: KnowledgeArea | undefined) =>
        found?.ouvrage.filter(({ item }) => !area || item.area === area);
    const ofProject = found?.company.filter(
        ({ item }) => !view.project || item.projects.some(({ id }) => id === view.project),
    );
    const company = query ? ofProject : allOf(sources.data)?.map(withSummary);
    const listed = query ? inArea(view.area) : allOf(entries.data)?.map(withSummary);
    const project = view.project ? sources.data?.pages[0]?.project : null;
    const overall = entries.data?.pages[0];
    const countOf = (area: KnowledgeArea | undefined) =>
        query ? inArea(area)?.length : area ? overall?.counts[area] : overall?.total;

    return (
        <SourceDrop
            hint={
                project ? t("knowledge.dropProjectHint", { project: project.name }) : t("knowledge.dropHint")
            }
            onFiles={(files) => {
                add(files);
                onViewChange({ project: view.project });
            }}
            className="flex min-h-0 flex-1 flex-col gap-5.5"
        >
            <PageHeader
                title={t("nav.knowledgeBase")}
                subtitle={t("knowledge.subtitle")}
                actions={
                    <>
                        <Link
                            to="/knowledge/note"
                            search={{ project: view.project }}
                            className={buttonClass("outline", "lg")}
                        >
                            <Icon name="pencil" />
                            {t("knowledge.writeNote")}
                        </Link>
                        <FileInputTrigger variant="primary" size="lg">
                            <Icon name="add" />
                            {t("knowledge.addFiles")}
                        </FileInputTrigger>
                    </>
                }
            />
            <Card className="flex-1">
                <Tabs
                    value={view.origin ?? "company"}
                    onValueChange={(value) =>
                        onViewChange((value as KnowledgeOrigin) === "ouvrage" ? { origin: "ouvrage" } : {})
                    }
                    className={panelClass}
                >
                    <TabsList
                        aria-label={t("knowledge.parts")}
                        end={
                            <SearchInput
                                label={t("knowledge.search")}
                                value={typed}
                                onValueChange={setTyped}
                                className="w-80 min-w-0 shrink"
                                inputClassName="h-9.5 border-table-line"
                            />
                        }
                    >
                        <TabsTab value="company">
                            {t("knowledge.company")}{" "}
                            <Count of={query ? company?.length : sources.data?.pages[0]?.total} />
                        </TabsTab>
                        <TabsTab value="ouvrage">
                            {t("knowledge.ouvrage")} <Count of={countOf(undefined)} />
                        </TabsTab>
                    </TabsList>
                    <TabsPanel value="company" className={panelClass}>
                        {project && (
                            <div className="flex border-b border-table-line px-5.5 py-3">
                                <ProjectFilter project={project} onClear={() => onViewChange({})} />
                            </div>
                        )}
                        <SourceTable
                            key={view.project}
                            onProject={({ id }) => onViewChange({ project: id })}
                            emptyText={project ? t("knowledge.emptyProject") : t("knowledge.empty")}
                            sources={company}
                            uploading={query ? [] : uploading}
                            failed={query ? failedSearch : sources.isError}
                            searching={query !== ""}
                            more={query ? undefined : moreOf(sources)}
                        />
                    </TabsPanel>
                    <TabsPanel value="ouvrage" className={panelClass}>
                        <FilterTabs
                            aria-label={t("knowledge.filterArea")}
                            className="gap-2 px-5.5 py-4"
                            value={view.area ?? "all"}
                            onValueChange={(value) =>
                                value &&
                                onViewChange({
                                    origin: "ouvrage",
                                    area: value === "all" ? undefined : (value as KnowledgeArea),
                                })
                            }
                        >
                            {[undefined, ...KNOWLEDGE_AREAS].map((area) => (
                                <FilterTab
                                    key={area ?? "all"}
                                    value={area ?? "all"}
                                    count={countOf(area) ?? null}
                                    className={filterTabClass}
                                >
                                    {t(area ? `knowledge.areas.${area}` : "knowledge.allAreas")}
                                </FilterTab>
                            ))}
                        </FilterTabs>
                        <EntryTable
                            key={view.area}
                            entries={listed}
                            failed={query ? failedSearch : entries.isError}
                            searching={query !== ""}
                            more={query ? undefined : moreOf(entries)}
                        />
                    </TabsPanel>
                </Tabs>
            </Card>
        </SourceDrop>
    );
}

const allOf = <T,>(data: { pages: { entries: T[] }[] } | undefined) =>
    data?.pages.flatMap((page) => page.entries);

const withSummary = <T extends { summary: string }>(item: T) => ({ item, excerpt: item.summary });

const moreOf = (list: {
    hasNextPage: boolean;
    isFetching: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => Promise<unknown>;
}) =>
    list.hasNextPage
        ? {
              loading: list.isFetchingNextPage,
              load: () => {
                  if (!list.isFetching) void list.fetchNextPage();
              },
          }
        : undefined;

const Count = ({ of }: { of: number | undefined }) =>
    of !== undefined && <span className="ms-1 text-[13px] tabular-nums">{of}</span>;
