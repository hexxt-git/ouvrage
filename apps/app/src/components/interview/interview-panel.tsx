import { useTranslation } from "react-i18next";
import type { Interview } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { cn } from "@ouvrage/ui/cn";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ouvrage/ui/tabs";
import { DocumentIcon } from "@/components/projects/document-icon";
import type { InterviewPanelName } from "./interview-view";
import { Draft, heldBy, Mark, Sheet, SteelGround, useWhy } from "./sheet";

const tabClass = "h-10 pb-1 data-selected:bg-brand before:bg-brand after:bg-brand";
const groundClass = "justify-center px-8 pt-9 lg:rounded-br-panel";

/**
 * Beside the questions once the kind of document is known, a sheet on the steel ground. It lists what the document
 * needs, then also holds the draft. Only what is on the sheet changes: the strip and the sheet stay put.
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
    const { needs, draft } = interview;
    const shown = draft ? (panel ?? "draft") : "needs";
    const covered = needs.filter(({ status }) => status === "covered").length;
    return (
        <Tabs
            value={shown}
            onValueChange={(value) => onPanelChange(value as InterviewPanelName)}
            className={cn("flex min-h-0 min-w-0 flex-col", className)}
        >
            <TabsList aria-label={t("interview.panel.label")} className="h-11.5">
                <TabsTab value="needs" className={tabClass}>
                    {t("interview.panel.needs")}{" "}
                    <span className="ms-2 text-[13px] tabular-nums">
                        {t("interview.panel.covered", { covered, count: needs.length })}
                    </span>
                </TabsTab>
                {draft && (
                    <TabsTab value="draft" className={tabClass}>
                        {t("interview.panel.draft")}
                    </TabsTab>
                )}
            </TabsList>
            <TabsPanel value="needs" className="flex min-h-0 flex-1 flex-col">
                <SteelGround className={groundClass}>
                    <Sheet className="max-w-130">
                        <Needs interview={interview} onOpen={onOpen} />
                    </Sheet>
                </SteelGround>
            </TabsPanel>
            {draft && (
                <TabsPanel value="draft" className="flex min-h-0 flex-1 flex-col">
                    <SteelGround className={groundClass}>
                        <Sheet className="max-w-130">
                            <Draft title={interview.title ?? ""} sections={draft} />
                        </Sheet>
                    </SteelGround>
                </TabsPanel>
            )}
        </Tabs>
    );
}

function Needs({
    interview: { title, kind, needs, steps },
    onOpen,
}: {
    interview: Interview;
    onOpen: (questionId: string) => void;
}) {
    const { t } = useTranslation();
    const whyOf = useWhy();
    return (
        <div className="pb-24">
            <div className="flex items-center gap-4 px-7 pt-7 pb-5">
                <DocumentIcon kind={kind!} size="lg" />
                <div className="flex min-w-0 flex-col gap-0.5">
                    <h2 className="text-xl leading-6.5 font-bold tracking-[-0.01em] text-balance text-ink">
                        {title}
                    </h2>
                    <p className="text-sm font-medium text-muted">{t(`documentKinds.${kind!}`)}</p>
                </div>
            </div>
            <ul aria-label={t("interview.panel.needs")}>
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
                    const rowClass = "flex min-h-11.5 w-full items-center gap-3 px-7 text-start";
                    return (
                        <li key={need.id} className="border-t border-table-line last:border-b">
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
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
