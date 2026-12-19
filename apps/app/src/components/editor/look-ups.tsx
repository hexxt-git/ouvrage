import { useTranslation } from "react-i18next";
import type { AssistantStep } from "@ouvrage/shared";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ouvrage/ui/collapsible";
import { Icon, type IconName } from "@ouvrage/ui/icon";
import { MusingMark } from "@/components/common/musing";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";

const ICONS: Record<AssistantStep["type"], IconName> = {
    search: "book",
    read: "document-text",
    web: "globe",
};
const SHOWN_MAX = 5;

/** Something found, as Markdown. */
export const asLink = ({ title, href }: { title: string; href: string }) =>
    `[${title.replace(/[[\]\\]/g, "\\$&")}](${href.replace(/\(/g, "%28").replace(/\)/g, "%29")})`;

/** What the assistant looked up, folded to one line, which names the look-up under way. */
export function LookUps({ steps }: { steps: AssistantStep[] }) {
    const { t } = useTranslation();
    if (!steps.length) return null;
    const unescaped = { interpolation: { escapeValue: false } };
    const running = steps.find(({ found }) => found === null);
    return (
        <Collapsible className="w-full">
            <CollapsibleTrigger className="-ms-2">
                {running ? <MusingMark /> : <Icon name="magnifier" className="size-4 shrink-0" />}
                <span role="status" className="min-w-0 truncate">
                    {running
                        ? t(
                              running.type === "read" && running.query
                                  ? "editor.lookUps.running.file"
                                  : `editor.lookUps.running.${running.type}`,
                              { query: running.query, ...unescaped },
                          )
                        : t("editor.lookUps.count", { count: steps.length })}
                </span>
            </CollapsibleTrigger>
            <CollapsiblePanel>
                <ul className="ms-1 flex flex-col gap-2.5 border-s border-table-line py-1.5 ps-3.5">
                    {steps.map(({ id, type, query, found }) => (
                        <li key={id} className="flex gap-2.5 text-sm leading-5">
                            <Icon name={ICONS[type]} className="mt-0.5 size-4 shrink-0 text-muted" />
                            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                <p className="font-display font-medium text-ink">
                                    {type === "read" && !found?.length
                                        ? query
                                            ? t("editor.lookUps.unread", { query, ...unescaped })
                                            : t("editor.lookUps.nothing")
                                        : t(`editor.lookUps.done.${type}`, { query, ...unescaped })}
                                </p>
                                {found && type !== "read" && (
                                    <ul className="flex flex-col text-[13px] leading-5 text-muted">
                                        {found.length ? (
                                            found.slice(0, SHOWN_MAX).map((item) => (
                                                <li key={item.href} className="min-w-0">
                                                    <RichTextView markdown={asLink(item)} />
                                                </li>
                                            ))
                                        ) : (
                                            <li>{t("editor.lookUps.nothing")}</li>
                                        )}
                                    </ul>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            </CollapsiblePanel>
        </Collapsible>
    );
}
