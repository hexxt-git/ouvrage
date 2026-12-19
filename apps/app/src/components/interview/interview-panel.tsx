import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Interview } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { cn } from "@ouvrage/ui/cn";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ouvrage/ui/tabs";
import { LookUps } from "@/components/common/look-ups";
import { Draft, heldBy, Mark, useWhy } from "./draft";
import type { InterviewPanelName } from "./interview-view";

/**
 * Beside the questions once the kind of document is known: the page the editor opens on at the end. It lists what the
 * document needs, then also holds the draft.
 */
export function InterviewPanel({
    interview,
    panel,
    onPanelChange,
    onOpen,
    className,
}: {
    interview: Interview;
    panel: InterviewPanelName | undefined;
    onPanelChange: (panel: InterviewPanelName) => void;
    onOpen: (questionId: string) => void;
    className?: string;
}) {
    const { t } = useTranslation();
    const { needs, draft, kind, title } = interview;
    const shown = draft ? (panel ?? "draft") : "needs";
    const covered = needs.filter(({ status }) => status === "covered").length;
    return (
        <Tabs
            value={shown}
            onValueChange={(value) => onPanelChange(value as InterviewPanelName)}
            className={cn("flex min-h-0 min-w-0 flex-col", className)}
        >
            <TabsList
                aria-label={t("interview.panel.label")}
                className="h-11.5"
                end={
                    <span className="truncate font-display text-sm font-medium text-ink-soft">
                        {t(`documentKinds.${kind!}`)}
                    </span>
                }
            >
                <TabsTab value="needs" className="text-[15px]">
                    {t("interview.panel.needs")}{" "}
                    <span className="ms-2 text-[13px] tabular-nums">
                        {t("interview.panel.covered", { covered, count: needs.length })}
                    </span>
                </TabsTab>
                {draft && (
                    <TabsTab value="draft" className="text-[15px]">
                        {t("interview.panel.draft")}
                    </TabsTab>
                )}
            </TabsList>
            <TabsPanel value="needs" className="flex min-h-0 flex-1 flex-col">
                <Page>
                    <div className="document">
                        <h1>{title}</h1>
                        <Needs interview={interview} onOpen={onOpen} />
                    </div>
                </Page>
            </TabsPanel>
            {draft && (
                <TabsPanel value="draft" className="flex min-h-0 flex-1 flex-col">
                    <Page>
                        <Draft title={title ?? ""} sections={draft} />
                        <LookUps steps={interview.draftLookUps} className="pt-4 pb-12" />
                    </Page>
                </TabsPanel>
            )}
        </Tabs>
    );
}

/** Scrolls by itself, with the margins of the editor's page. */
const Page = ({ children }: { children: ReactNode }) => (
    <div
        tabIndex={-1}
        className="@container-[size] relative min-h-0 flex-1 overflow-y-auto px-[max(2rem,calc(50%-22.5rem))] pt-11 max-md:px-5 max-md:pt-7 outline-none"
    >
        {children}
    </div>
);

function Needs({
    interview: { needs, steps },
    onOpen,
}: {
    interview: Interview;
    onOpen: (questionId: string) => void;
}) {
    const { t } = useTranslation();
    const whyOf = useWhy();
    return (
        <div role="list" aria-label={t("interview.panel.needs")} className="font-display">
            {needs.map((need) => {
                const held = heldBy(steps, need.id);
                const why = whyOf(steps, need);
                const row = (
                    <>
                        <Mark status={need.status} />
                        <span
                            className={cn(
                                "min-w-0 flex-1 text-[15px] leading-5 font-semibold text-ink transition-colors",
                                need.status === "missing" && "font-medium text-muted",
                            )}
                        >
                            {need.label}
                        </span>
                        <span className="sr-only">{t(`interview.panel.statuses.${need.status}`)}</span>
                        {why && <span className="shrink-0 text-sm font-medium text-muted">{why}</span>}
                    </>
                );
                const rowClass = "flex min-h-11.5 w-full items-center gap-3 text-start";
                return (
                    <div key={need.id} role="listitem" className="border-t border-table-line last:border-b">
                        {held ? (
                            <BaseButton
                                onClick={() => onOpen(held.question.id)}
                                className={cn(
                                    rowClass,
                                    "cursor-pointer outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                                )}
                            >
                                {row}
                            </BaseButton>
                        ) : (
                            <span className={rowClass}>{row}</span>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
