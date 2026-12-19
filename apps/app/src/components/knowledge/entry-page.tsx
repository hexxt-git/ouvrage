import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { KnowledgeEntry } from "@ouvrage/shared";
import { Icon } from "@ouvrage/ui/icon";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { RichTextView } from "@/components/common/rich-text/rich-text-view";
import { BreadcrumbBar } from "@/components/shell/breadcrumb-bar";
import { localeOf } from "@/i18n";
import { useTRPC } from "@/trpc";
import { AREA_ICONS } from "./area-icons";
import { Fact, Lede, Notice, Reading, ReadingSkeleton } from "./reading";

export function EntryText({
    entry: { confidence, summary, markdown },
}: {
    entry: Pick<KnowledgeEntry, "confidence" | "summary" | "markdown">;
}) {
    const { t } = useTranslation();
    return (
        <>
            {confidence !== "confirmed" && <Notice>{t(`knowledge.confidence.${confidence}`)}</Notice>}
            <Lede>{summary}</Lede>
            <RichTextView page markdown={markdown} />
        </>
    );
}

/** One of the entries that come with Ouvrage, with what it was written from. */
export function EntryPage({ id }: { id: string }) {
    const { t, i18n } = useTranslation();
    const trpc = useTRPC();
    const { data: entry, isError } = useQuery(
        trpc.knowledge.entry.queryOptions({ id, locale: localeOf(i18n.resolvedLanguage) }),
    );
    const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "long", timeZone: "UTC" });
    return (
        <>
            <BreadcrumbBar to="/knowledge" search={{ origin: "ouvrage" }} parent={t("nav.knowledgeBase")}>
                {entry || isError ? (
                    <h1 className="truncate">{entry?.title ?? t("knowledge.entryNotFound")}</h1>
                ) : (
                    <Skeleton className="w-56" />
                )}
            </BreadcrumbBar>
            {!entry && !isError && <ReadingSkeleton />}
            {entry && (
                <Reading
                    aside={
                        <>
                            <Fact name={t("knowledge.columns.area")}>
                                <span className="flex items-center gap-2">
                                    <Icon name={AREA_ICONS[entry.area]} />
                                    {t(`knowledge.areas.${entry.area}`)}
                                </span>
                            </Fact>
                            <Fact name={t("knowledge.checked")}>
                                <time dateTime={entry.checked}>{date.format(new Date(entry.checked))}</time>
                            </Fact>
                            {entry.kinds.length > 0 && (
                                <Fact name={t("knowledge.usefulFor")}>
                                    <ul>
                                        {entry.kinds.map((kind) => (
                                            <li key={kind}>{t(`documentKinds.${kind}`)}</li>
                                        ))}
                                    </ul>
                                </Fact>
                            )}
                            <Fact name={t("knowledge.sources")}>
                                <ul className="flex flex-col gap-2.5 pt-0.5 text-sm leading-5">
                                    {entry.sources.map(({ title, url }) => (
                                        <li key={url}>
                                            <a
                                                href={url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="rounded-sm text-link underline decoration-current/35 underline-offset-3 outline-none hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring"
                                            >
                                                {title}
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </Fact>
                            <p className="text-sm leading-5 font-medium text-muted">
                                {t("knowledge.notAdvice")}
                            </p>
                        </>
                    }
                >
                    <EntryText entry={entry} />
                </Reading>
            )}
        </>
    );
}
