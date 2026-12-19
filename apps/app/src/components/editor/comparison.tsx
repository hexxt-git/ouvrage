import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { ComparedPassage, Comparison as Compared, Finding } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { toast } from "@ouvrage/ui/toast";
import { Badge } from "@ouvrage/ui/table";
import { showPassage } from "./show-passage";
import type { Desk } from "./use-desk";

const TONES = { contradiction: "negative", overlap: "waiting", gap: "neutral" } as const satisfies Record<
    Finding["type"],
    string
>;

const sideClass =
    "flex min-w-0 cursor-pointer flex-col gap-0.5 rounded-sm text-start outline-none focus-visible:ring-2 focus-visible:ring-ring [&:hover_q]:text-ink";

function Words({ title, passage: { section, quote } }: { title: string; passage: ComparedPassage }) {
    return (
        <>
            <span className="truncate text-[13px] leading-4.5 font-medium text-muted">
                {title} · {section}
            </span>
            <q className="line-clamp-3 font-sans text-sm leading-5 text-ink-soft transition-colors">
                {quote}
            </q>
        </>
    );
}

/** What stands against what in the documents that were read together. Each side leads to its passage. */
export function Comparison({ desk, comparison }: { desk: Desk; comparison: Compared }) {
    const { t } = useTranslation();
    const { documents, findings } = comparison;
    const names = documents.map(({ title }) => title).join(", ");
    return (
        <section
            aria-label={t("compared.label", { names, interpolation: { escapeValue: false } })}
            className="w-full overflow-hidden rounded-card border border-edge font-display"
        >
            <h3 className="border-b border-table-line bg-band px-3.5 py-2 text-sm leading-5 font-semibold text-pretty text-ink">
                {t("compared.label", { names, interpolation: { escapeValue: false } })}
            </h3>
            {findings.length === 0 && (
                <p className="px-3.5 py-2.5 text-sm font-medium text-muted">{t("compared.nothing")}</p>
            )}
            <ul>
                {findings.map(({ type, summary, here, there }, at) => {
                    const other = documents.find(({ id }) => id === there?.document);
                    return (
                        <li
                            key={at}
                            className="flex flex-col gap-2 border-b border-table-line px-3.5 py-3 last:border-b-0"
                        >
                            <p className="text-sm leading-5 font-semibold text-pretty text-ink">
                                <Badge tone={TONES[type]}>{t(`compared.types.${type}`)}</Badge>{" "}
                                <span className="align-middle">{summary}</span>
                            </p>
                            {here && (
                                <BaseButton
                                    className={sideClass}
                                    onClick={() => {
                                        if (!showPassage(desk.editor, here)) toast.error(t("compared.gone"));
                                    }}
                                >
                                    <Words title={t("compared.here")} passage={here} />
                                </BaseButton>
                            )}
                            {there && other && (
                                <Link
                                    to="/projects/$id/documents/$documentId"
                                    params={{ id: other.project.id, documentId: other.id }}
                                    search={{ section: there.section, passage: there.quote }}
                                    className={sideClass}
                                >
                                    <Words title={other.title} passage={there} />
                                </Link>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
