import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@ouvrage/ui/popover";
import { buttonClass } from "@ouvrage/ui/button";
import type { EditorState } from "@tiptap/pm/state";
import { useEditorState, type Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import type { ReviewCategory } from "@ouvrage/shared";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { IconButton } from "@ouvrage/ui/icon-button";
import { BLOCKS, INSERTS } from "@/components/common/rich-text/blocks";
import { bringTo } from "./bring-to";
import { CategoryMark } from "./category-mark";
import { foldAll, foldsOf, sectionBy, toggleSection, unfoldAt } from "./folds";
import { blocksIn, placeOfBlock } from "./outline-blocks";
import { reviewOf } from "./review";

const INDENTS = ["", "", "ps-3", "ps-6"];
/** Past this many marks only those of the main sections are drawn. */
const MARKS_MAX = 28;
const MARKS: Record<ReviewCategory, string> = {
    ambiguity: "bg-issue-ambiguity",
    missing: "bg-issue-missing",
    repetition: "bg-issue-repetition",
    contradiction: "bg-issue-contradiction",
    compliance: "bg-issue-compliance",
};
const KINDS = { ...BLOCKS, ...INSERTS };
/** How far under the top of the window a section is brought, in pixels. */
const ABOVE = 28;

/** What the outline shows, without where it stands: typing then leaves it alone. */
function rowsOf(state: EditorState) {
    const { sections, folded } = foldsOf(state);
    const { open } = reviewOf(state);
    const headings = sections.filter(({ position, level }) => level > 1 || position > 0);
    let hiddenTo = 0;
    return headings.flatMap(({ id, position, from, end, level, text }, at) => {
        if (position < hiddenTo) return [];
        const shut = folded.has(id);
        if (shut) hiddenTo = end;
        // Its own issues, and those of the sections it hides.
        const next = Math.min(headings[at + 1]?.position ?? end, end);
        const until = shut ? end : next;
        const left = open
            .filter((issue) => issue.from >= position && issue.from < until)
            .map((issue) => ({ id: issue.id, category: issue.category }));
        const blocks = shut ? [] : blocksIn(state.doc, from, next);
        return [{ id, level, text, shut, foldable: from < end, left, blocks }];
    });
}

type Props = { editor: Editor; scroller: RefObject<HTMLElement | null> };

/** The sections, which one is being read, and the way to each. */
function useSections({ editor, scroller }: Props) {
    const rows = useEditorState({ editor, selector: ({ editor }) => rowsOf(editor.state) });
    const [reading, setReading] = useState<string>();

    const look = useEffectEvent(() => {
        const view = scroller.current!;
        const line = view.getBoundingClientRect().top + view.clientHeight * 0.35;
        const places = new Map(foldsOf(editor.state).sections.map(({ id, position }) => [id, position]));
        const topOf = (id: string) => {
            const heading = editor.view.nodeDOM(places.get(id) ?? -1);
            return heading instanceof HTMLElement ? heading.getBoundingClientRect().top : Infinity;
        };
        // They stand in order, so halving finds the last one above the line.
        let [low, high] = [0, rows.length - 1];
        while (low < high) {
            const middle = Math.ceil((low + high) / 2);
            if (topOf(rows[middle]!.id) <= line) low = middle;
            else high = middle - 1;
        }
        setReading(rows[low]?.id);
    });
    useEffect(() => {
        const view = scroller.current!;
        const onScroll = () => look();
        view.addEventListener("scroll", onScroll, { passive: true });
        return () => view.removeEventListener("scroll", onScroll);
    }, [scroller]);
    useEffect(() => look(), [rows]);

    /** To a section, or to one of its blocks. */
    function go(id: string, block?: number) {
        const section = sectionBy(editor, id);
        const position =
            section &&
            (block === undefined ? section.position : placeOfBlock(editor.state.doc, section.from, block));
        if (position === undefined) return;
        unfoldAt(editor, position);
        const heading = editor.view.nodeDOM(position);
        const view = scroller.current;
        if (heading instanceof HTMLElement && view) bringTo(view, heading, ABOVE / view.clientHeight);
    }

    return { editor, rows, reading, go };
}
type Sections = ReturnType<typeof useSections>;

/** Where there are no marks to rest the mouse on: the sections behind a button. */
export function SectionsButton(props: Props) {
    const { t } = useTranslation();
    const sections = useSections(props);
    const [open, setOpen] = useState(false);
    if (!sections.rows.length) return null;
    return (
        <Popover open={open} onOpenChange={(next) => setOpen(next)}>
            <PopoverTrigger
                aria-label={t("editor.outline")}
                className={buttonClass(
                    "ghost",
                    "md",
                    "size-8 shrink-0 px-0 text-ink-soft data-open:bg-hover",
                )}
            >
                <Icon name="list-bullet" className="size-5" />
            </PopoverTrigger>
            <PopoverContent
                align="start"
                aria-label={t("editor.outline")}
                className="max-h-(--available-height) w-80 overflow-y-auto"
            >
                <SectionList
                    {...sections}
                    go={(id, block) => {
                        setOpen(false);
                        sections.go(id, block);
                    }}
                />
            </PopoverContent>
        </Popover>
    );
}

/** Every section with the blocks in it, its issues, and the one being read. A folded one keeps what is under it to itself. */
export function Outline(props: Props) {
    const { t } = useTranslation();
    const sections = useSections(props);
    const { rows, reading } = sections;
    const marked = rows.length > MARKS_MAX ? rows.filter(({ level }) => level < 3) : rows;
    if (!rows.length) return null;
    return (
        <div className="group/outline absolute start-2 top-1/2 z-6 -translate-y-1/2">
            <div
                aria-hidden="true"
                className="flex max-h-[70cqh] flex-col overflow-hidden py-2 pe-3 ps-1.5 group-focus-within/outline:invisible group-hover/outline:invisible"
            >
                {marked.map(({ id, level, left }) => (
                    <span key={id} className="flex h-3.5 min-h-1 items-center">
                        <span
                            className={cn(
                                "h-0.5 rounded-[1px] bg-fold transition-[width] duration-200 ease-settle motion-reduce:transition-none",
                                level > 2 ? "w-2" : "w-3",
                                left[0] && MARKS[left[0].category],
                                id === reading && "w-5 bg-ink",
                            )}
                        />
                    </span>
                ))}
            </div>
            {/* Never display: none, or the keyboard couldn't open it. */}
            <nav
                aria-label={t("editor.outline")}
                className="pointer-events-none absolute start-0 top-1/2 max-h-[80vh] w-66 -translate-y-1/2 overflow-y-auto rounded-card border border-edge bg-surface shadow-float p-1.5 opacity-0 transition-opacity duration-100 group-focus-within/outline:pointer-events-auto group-focus-within/outline:opacity-100 group-hover/outline:pointer-events-auto group-hover/outline:opacity-100 motion-reduce:transition-none"
            >
                <SectionList {...sections} />
            </nav>
        </div>
    );
}

function SectionList({ editor, rows, reading, go }: Sections) {
    const { t } = useTranslation();
    const list = useRef<HTMLUListElement>(null);
    const anyShut = rows.some(({ shut }) => shut);
    const foldable = rows.some((row) => row.foldable);
    useEffect(() => {
        list.current?.querySelector("[aria-current]")?.closest("li")?.scrollIntoView({ block: "nearest" });
    }, [reading]);
    return (
        <>
            {foldable && (
                <div className="flex items-center justify-between ps-2 font-display text-xs font-semibold text-muted">
                    {t("editor.outline")}
                    <IconButton
                        icon="chevron-down"
                        iconClassName={cn(anyShut && "-rotate-90")}
                        label={t(anyShut ? "editor.folds.openAll" : "editor.folds.closeAll")}
                        className="size-6 in-sheet:size-10"
                        onClick={() => foldAll(editor, !anyShut)}
                    />
                </div>
            )}
            <ul ref={list} className="flex flex-col font-display">
                {rows.map(({ id, level, text, shut, foldable, left, blocks }) => {
                    const name = text || t("editor.untitled");
                    return (
                        <li key={id} className={INDENTS[level - 1]}>
                            <div
                                className={cn(
                                    "flex items-center rounded-md transition-colors hover:bg-hover",
                                    id === reading && "bg-brand/45 hover:bg-brand/45",
                                )}
                            >
                                {foldable ? (
                                    <BaseButton
                                        aria-expanded={!shut}
                                        aria-label={t(shut ? "editor.folds.open" : "editor.folds.close", {
                                            name,
                                        })}
                                        onClick={() => toggleSection(editor, id)}
                                        className="flex h-6 w-5 in-sheet:h-11 in-sheet:w-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                        <Icon
                                            name="chevron-down"
                                            className={cn(
                                                "size-3 transition-transform",
                                                shut && "-rotate-90",
                                            )}
                                        />
                                    </BaseButton>
                                ) : (
                                    <span className="w-5 shrink-0 in-sheet:w-10" />
                                )}
                                <BaseButton
                                    aria-current={id === reading || undefined}
                                    onClick={({ detail, currentTarget }) => {
                                        go(id);
                                        // Pressed with the mouse, the list closes as the pointer leaves it.
                                        if (detail) currentTarget.blur();
                                    }}
                                    title={text}
                                    className={cn(
                                        "flex h-6 in-sheet:h-11 in-sheet:text-[15px] min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md pe-1.5 text-start text-[13px] leading-4.5 outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current]:text-ink",
                                        level > 2 ? "font-medium text-ink-soft" : "font-semibold text-ink",
                                    )}
                                >
                                    <span className="min-w-0 flex-1 truncate">{name}</span>
                                    {left.length > 0 && (
                                        <span className="flex gap-1">
                                            <span className="sr-only">
                                                {t("editor.issues", { count: left.length })}
                                            </span>
                                            {[...new Set(left.map(({ category }) => category))].map(
                                                (category) => (
                                                    <CategoryMark key={category} category={category} />
                                                ),
                                            )}
                                        </span>
                                    )}
                                </BaseButton>
                            </div>
                            {blocks.length > 0 && (
                                <ul className="ps-5 in-sheet:ps-10">
                                    {blocks.map(({ at, kind, text }) => (
                                        <li key={at}>
                                            <BaseButton
                                                onClick={({ detail, currentTarget }) => {
                                                    go(id, at);
                                                    if (detail) currentTarget.blur();
                                                }}
                                                title={text}
                                                className="flex h-5 in-sheet:h-9 in-sheet:text-sm w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-sm pe-1.5 text-start text-xs font-medium text-muted outline-none transition-colors hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
                                            >
                                                <Icon name={KINDS[kind].icon} className="size-3 shrink-0" />
                                                <span className="min-w-0 flex-1 truncate">
                                                    {text || t(`editor.blocks.${kind}`)}
                                                </span>
                                            </BaseButton>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    );
                })}
            </ul>
        </>
    );
}
