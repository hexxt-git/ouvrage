import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { DocumentDetails, Person } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@ouvrage/ui/popover";
import { IconButton } from "@ouvrage/ui/icon-button";
import { StoredImage } from "@/components/common/rich-text/stored-image";
import { AvatarStack } from "@ouvrage/ui/table";
import { timeAgo } from "@/libs/time-ago";
import { diffWords, type DiffRow } from "./diff";
import { DiffText } from "./diff-text";
import { compare, type Line } from "./document-lines";
import { CURRENT } from "./document-view";

type Entry = { id: string; savedAt: Date; people: Person[]; markdown: string };

/** The document's versions, and what changed in the one picked, shown as the assistant's changes are. */
export function History({
    document,
    selected,
    onSelect,
}: {
    document: DocumentDetails;
    selected: string;
    onSelect: (id: string) => void;
}) {
    const { t } = useTranslation();
    const nameOf = useVersionName();
    /** Whether the list is open, where it has no room of its own. */
    const [listed, setListed] = useState(false);
    const entries: Entry[] = [
        { id: CURRENT, savedAt: document.updatedAt, people: [], markdown: document.markdown },
        ...document.versions,
    ];
    const index = Math.max(
        entries.findIndex(({ id }) => id === selected),
        0,
    );
    const entry = entries[index]!;
    const rows = compare(entries[index + 1]?.markdown ?? null, entry.markdown);
    return (
        <div className="-mx-page -mb-page flex min-h-0 flex-1 max-lg:flex-col">
            <Popover open={listed} onOpenChange={(next) => setListed(next)}>
                <PopoverTrigger className="flex h-11.5 shrink-0 cursor-pointer items-center justify-between gap-3 border-b border-table-line bg-raised px-page font-display text-sm font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-open:bg-hover lg:hidden">
                    <span className="truncate first-letter:uppercase">
                        {entry.id === CURRENT ? t("editor.history.now") : nameOf(entry.savedAt)}
                    </span>
                    <Icon name="chevron-down" className="text-muted" />
                </PopoverTrigger>
                <PopoverContent
                    align="start"
                    aria-label={t("editor.history.label")}
                    className="max-h-(--available-height) w-90 overflow-y-auto px-0"
                >
                    <VersionList
                        entries={entries}
                        selected={entry.id}
                        onSelect={(id) => {
                            setListed(false);
                            onSelect(id);
                        }}
                    />
                </PopoverContent>
            </Popover>
            <ComparedText key={entry.id} rows={rows} first={index === entries.length - 1} />
            <nav
                aria-label={t("editor.history.label")}
                className="relative w-90 shrink-0 max-lg:hidden overflow-y-auto border-s border-table-line"
            >
                <VersionList entries={entries} selected={entry.id} onSelect={onSelect} />
            </nav>
        </div>
    );
}

/** Where each change starts: lines that changed next to each other are one. */
const changeStarts = (rows: DiffRow<Line>[]) =>
    rows.flatMap(({ type }, index) =>
        type !== "same" && (index === 0 || rows[index - 1]!.type === "same") ? [index] : [],
    );

function useVersionName() {
    const { i18n } = useTranslation();
    const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
        weekday: "short",
        day: "numeric",
        month: "long",
        hour: "numeric",
        minute: "2-digit",
    });
    return (savedAt: Date) => date.format(savedAt);
}

function VersionList({
    entries,
    selected,
    onSelect,
}: {
    entries: Entry[];
    selected: string;
    onSelect: (id: string) => void;
}) {
    const { t, i18n } = useTranslation();
    const locale = i18n.resolvedLanguage;
    const nameOf = useVersionName();
    const changed = (index: number) => {
        const before = entries[index + 1];
        if (!before) return t("editor.history.first");
        const count = changeStarts(compare(before.markdown, entries[index]!.markdown)).length;
        return count ? t("editor.history.changes", { count }) : t("editor.history.same");
    };
    return (
        <ul className="font-display">
            {entries.map(({ id, savedAt, people }, index) => {
                const now = id === CURRENT;
                const name = now ? t("editor.history.now") : nameOf(savedAt);
                const note = now ? t("projects.edited", { time: timeAgo(savedAt, locale) }) : changed(index);
                return (
                    <li key={id} className="border-b border-table-line">
                        <BaseButton
                            aria-label={[name, note, ...people.map((person) => person.name)].join(", ")}
                            aria-current={id === selected || undefined}
                            onClick={() => onSelect(id)}
                            className="flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-start outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current]:bg-hover"
                        >
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                <span className="truncate text-[15px] leading-5 font-semibold text-ink tabular-nums first-letter:uppercase">
                                    {name}
                                </span>
                                <span className="truncate text-sm font-medium text-muted tabular-nums">
                                    {note}
                                </span>
                            </span>
                            <AvatarStack people={people} />
                        </BaseButton>
                    </li>
                );
            })}
        </ul>
    );
}

function ComparedText({ rows, first }: { rows: DiffRow<Line>[]; first: boolean }) {
    const { t } = useTranslation();
    const scroller = useRef<HTMLDivElement>(null);
    const [at, setAt] = useState(0);
    const starts = changeStarts(rows);
    function go(step: number) {
        const next = (at + step + starts.length) % starts.length;
        setAt(next);
        scroller.current!.querySelector(`[data-start="${starts[next]}"]`)?.scrollIntoView({
            block: "center",
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
    }
    return (
        <div className="relative flex min-h-0 min-w-0 flex-1">
            <div
                ref={scroller}
                className="relative min-w-0 flex-1 overflow-y-auto px-12 pt-10 pb-40 max-md:px-5 max-md:pt-6"
            >
                <article className="document compared mx-auto max-w-200">
                    {rows.map((row, index) => (
                        <div key={index} data-start={starts.includes(index) ? index : undefined}>
                            <ComparedLine row={row} />
                        </div>
                    ))}
                </article>
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
                <div className="pointer-events-auto flex h-12 items-center gap-1 rounded-card border border-edge bg-surface shadow-float px-2 font-display">
                    {starts.length > 1 && (
                        <IconButton
                            icon="arrow-up"
                            side="top"
                            label={t("editor.previousChange")}
                            className="size-8"
                            onClick={() => go(-1)}
                        />
                    )}
                    <span className="px-3 text-sm font-semibold text-ink tabular-nums">
                        {first
                            ? t("editor.history.first")
                            : starts.length
                              ? t("editor.history.changes", { count: starts.length })
                              : t("editor.history.same")}
                    </span>
                    {starts.length > 1 && (
                        <IconButton
                            icon="arrow-up"
                            iconClassName="rotate-180"
                            side="top"
                            label={t("editor.nextChange")}
                            className="size-8"
                            onClick={() => go(1)}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}

function ComparedLine({ row }: { row: DiffRow<Line> }) {
    const { t } = useTranslation();
    if (row.type === "same") return <PlainLine line={row.after} />;
    return (
        <>
            {"before" in row && (
                <div className="change-old" data-kind={row.before.kind}>
                    <span className="sr-only">{t("editor.history.removed")}</span>
                    <PlainLine
                        line={row.before}
                        other={"after" in row ? row.after : undefined}
                        side="before"
                    />
                </div>
            )}
            {"after" in row && (
                <div
                    className={cn("change-new", !("before" in row) && "change-alone")}
                    data-kind={row.after.kind}
                >
                    <span className="sr-only">{t("editor.history.added")}</span>
                    <PlainLine
                        line={row.after}
                        other={"before" in row ? row.before : undefined}
                        side="after"
                    />
                </div>
            )}
        </>
    );
}

/** A line, with the words that differ from its `other` version marked. */
function PlainLine({ line, other, side = "after" }: { line: Line; other?: Line; side?: "before" | "after" }) {
    const worded = (text: string, against: string | undefined) =>
        against === undefined ? (
            text
        ) : (
            <DiffText
                side={side}
                parts={side === "after" ? diffWords(against, text) : diffWords(text, against)}
            />
        );
    const { kind, cells, depth } = line;
    if (kind === "rule") return <hr />;
    if (cells)
        return (
            <div
                className={cn("compared-row", kind === "head" && "compared-head")}
                style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}
            >
                {cells.map((cell, index) => (
                    <span key={index}>{worded(cell, other?.cells?.[index])}</span>
                ))}
            </div>
        );
    const text = worded(line.text, other?.text);
    if (kind === "bullet" || kind === "number" || kind === "check")
        return (
            <p className="compared-item" style={{ marginInlineStart: `${depth * 1.5}rem` }}>
                <span aria-hidden="true">
                    {kind === "number" ? (
                        `${line.figure}.`
                    ) : (
                        <span
                            className={kind === "check" ? "compared-box" : "compared-dot"}
                            data-checked={line.checked || undefined}
                        />
                    )}
                </span>
                <span>{text}</span>
            </p>
        );
    if (kind === "quote") return <blockquote>{text}</blockquote>;
    if (kind === "code")
        return (
            <pre className="compared-code">
                <code>{text || "\u00a0"}</code>
            </pre>
        );
    if (kind === "image")
        return (
            <figure className="compared-image">
                <StoredImage src={line.src!} alt={line.text} />
                {line.text && <figcaption>{text}</figcaption>}
            </figure>
        );
    const Tag = kind as "h1" | "h2" | "h3" | "h4" | "p";
    return <Tag>{text}</Tag>;
}
