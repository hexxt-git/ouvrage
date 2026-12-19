import { useTranslation } from "react-i18next";
import type { AssistantStep } from "@ouvrage/shared";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ouvrage/ui/collapsible";
import { cn } from "@ouvrage/ui/cn";
import { Icon, type IconName } from "@ouvrage/ui/icon";
import { MusingMark } from "./musing";
import { RichTextView } from "./rich-text/rich-text-view";

/** As many as one search gives. */
const SHOWN_MAX = 8;

const PLACES = ["documents", "company", "ouvrage", "web"] as const;
type Place = (typeof PLACES)[number];

const PLACE_ICONS: Record<Place, IconName> = {
    documents: "document-text",
    company: "folder",
    ouvrage: "book",
    web: "globe",
};

const placeOf = (href: string): Place =>
    href.startsWith("document:")
        ? "documents"
        : href.startsWith("knowledge:company/")
          ? "company"
          : href.startsWith("knowledge:")
            ? "ouvrage"
            : "web";

/** Where a look-up of each kind looks, whether it finds something there or not. */
const LOOKS_IN: Record<AssistantStep["type"], readonly Place[]> = {
    search: ["documents", "company", "ouvrage"],
    list: ["documents"],
    read: [],
    web: ["web"],
};

type Found = NonNullable<AssistantStep["found"]>;

/** Something found, as Markdown. */
export const asLink = ({ title, href }: Found[number]) =>
    `[${title.replace(/[[\]\\]/g, "\\$&")}](${href.replace(/\(/g, "%28").replace(/\)/g, "%29")})`;

const unescaped = { interpolation: { escapeValue: false } };

/** What the agent looked up and where, folded to one line, which names the look-up under way. */
export function LookUps({ steps, className }: { steps: AssistantStep[]; className?: string }) {
    const { t, i18n } = useTranslation();
    if (!steps.length) return null;
    const running = steps.findLast(({ found }) => found === null);
    const places = PLACES.filter((place) =>
        steps.some(
            ({ type, found }) =>
                LOOKS_IN[type].includes(place) || found?.some(({ href }) => placeOf(href) === place),
        ),
    );
    const named = new Intl.ListFormat(i18n.resolvedLanguage, { type: "conjunction" }).format(
        places.map((place) => t(`lookUps.places.${place}`)),
    );
    return (
        <Collapsible className={cn("w-full", className)}>
            <CollapsibleTrigger className="-ms-2 max-w-full">
                {running ? <MusingMark /> : <Icon name="magnifier" className="size-4 shrink-0" />}
                <span role="status" className="min-w-0 truncate">
                    {running
                        ? t(
                              running.type === "read" && running.query
                                  ? "lookUps.running.file"
                                  : running.type === "list" && running.query
                                    ? "lookUps.running.titles"
                                    : `lookUps.running.${running.type}`,
                              { query: running.query, ...unescaped },
                          )
                        : named
                          ? t("lookUps.in", { count: steps.length, places: named })
                          : t("lookUps.count", { count: steps.length })}
                </span>
            </CollapsibleTrigger>
            <CollapsiblePanel>
                <ol className="ms-1 flex flex-col gap-2.5 border-s border-table-line py-1 ps-3.5">
                    {steps.map((step) => (
                        <Step key={step.id} step={step} />
                    ))}
                </ol>
            </CollapsiblePanel>
        </Collapsible>
    );
}

/** A title with its place as an icon, on one line: a list of tags would be a pile of grey boxes. */
function Title({ item }: { item: Found[number] }) {
    const { t } = useTranslation();
    const place = placeOf(item.href);
    return (
        <span className="flex min-w-0 items-center gap-2" title={item.title}>
            <Icon name={PLACE_ICONS[place]} className="size-3.5 shrink-0 text-muted" />
            <span className="sr-only">{t(`lookUps.named.${place}`)}</span>
            <RichTextView
                markdown={asLink(item)}
                className="min-w-0 flex-1 font-display text-[13px] leading-6 font-medium text-ink-soft [&_.tag]:bg-transparent [&_.tag]:p-0 [&_.tag]:font-medium [&_.tag]:text-inherit [&_.tag]:hover:text-ink [&_a]:text-inherit! [&_a]:no-underline! [&_a]:hover:underline! [&_p]:truncate"
            />
        </span>
    );
}

function Step({ step: { type, query, found } }: { step: AssistantStep }) {
    const { t, i18n } = useTranslation();
    const [read] = type === "read" ? (found ?? []) : [];
    if (read)
        return (
            <li>
                <Title item={read} />
            </li>
        );
    const without = LOOKS_IN[type].filter((place) => !found?.some(({ href }) => placeOf(href) === place));
    const more = (found?.length ?? 0) - SHOWN_MAX;
    return (
        <li className="flex flex-col">
            <p className="font-display text-sm leading-5.5 font-semibold wrap-anywhere text-ink">
                {type === "read"
                    ? query
                        ? t("lookUps.unread", { query, ...unescaped })
                        : t(found ? "lookUps.nothing" : "lookUps.running.read")
                    : query || t("lookUps.allDocuments")}
            </p>
            {found && type !== "read" && (
                <ul>
                    {found.slice(0, SHOWN_MAX).map((item) => (
                        <li key={item.href}>
                            <Title item={item} />
                        </li>
                    ))}
                    {more > 0 && (
                        <li className="text-[13px] leading-6 font-medium text-muted">
                            {t("lookUps.more", { count: more })}
                        </li>
                    )}
                    {without.length > 0 && (
                        <li className="font-display text-[13px] leading-6 font-medium text-muted">
                            {t("lookUps.nothingIn", {
                                places: new Intl.ListFormat(i18n.resolvedLanguage, {
                                    type: "disjunction",
                                }).format(without.map((place) => t(`lookUps.places.${place}`))),
                                ...unescaped,
                            })}
                        </li>
                    )}
                </ul>
            )}
        </li>
    );
}
