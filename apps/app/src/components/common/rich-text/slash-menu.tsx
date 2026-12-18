import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { Icon, type IconName } from "@ouvrage/ui/icon";
import {
    TriggerMenu,
    TriggerMenuContent,
    TriggerMenuEmpty,
    TriggerMenuItem,
    TriggerMenuList,
    type TriggerMenuDataItem,
} from "@ouvrage/ui/trigger-menu";
import { adapterFor } from "./adapter";
import { BLOCKS, blocksIn, INSERTS, insertsIn, type BlockName, type InsertName } from "./blocks";
import { TableSize } from "./table-size";

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

type Entry = BlockName | InsertName | "ask" | "draw";

/** In a cell there are only lines and lists. */
const IN_CELLS: Entry[] = ["text", "bullets", "numbers", "checklist", "image", "ask"];

/** Typing / opens the blocks that can be put here, and the assistant where there is one. */
export function SlashMenu({
    editor,
    onAsk,
    onDraw,
    onImage,
}: {
    editor: Editor;
    onAsk?: () => void;
    /** Asks the assistant for an image. */
    onDraw?: () => void;
    /** Asks for the image to put where the caret is. */
    onImage?: () => void;
}) {
    const { t } = useTranslation();
    const [adapter] = useState(() => adapterFor(editor));
    const [sizing, setSizing] = useState(false);
    const looks: Record<Entry, { icon: IconName; typed?: string }> = {
        ...BLOCKS,
        ...INSERTS,
        ask: { icon: "chat" },
        draw: { icon: "image" },
    };
    const offered: Entry[] = [
        ...blocksIn(editor.schema),
        ...insertsIn(editor.schema).filter((name) => name !== "image" || onImage),
        ...(onDraw ? (["draw"] as const) : []),
        ...(onAsk ? (["ask"] as const) : []),
    ];
    const entries = offered.map((value) => ({
        value,
        label: t(`editor.blocks.${value}`),
        words: plain(`${t(`editor.blocks.${value}`)} ${t(`editor.blockKeywords.${value}`)}`),
    }));

    /** Entries with a word that starts this way, those named so first. */
    function matching(query: string) {
        const typed = plain(query.trim());
        const named = ({ words }: { words: string }) => words.startsWith(typed);
        const inTable = editor.isActive("table");
        return entries
            .filter(
                ({ value, words }) =>
                    (!inTable || IN_CELLS.includes(value)) && ` ${words}`.includes(` ${typed}`),
            )
            .sort((a, b) => Number(named(b)) - Number(named(a)))
            .map(({ value, label }) => ({ value, label }));
    }

    function choose(entry: Entry, { start, end }: { start: number; end: number }) {
        const chain = editor.chain().focus().deleteRange({ from: start, to: end });
        if (entry === "divider") chain.setHorizontalRule().run();
        else if (entry in BLOCKS) BLOCKS[entry as BlockName].turn(chain).run();
        else chain.run();
        if (entry === "table") setSizing(true);
        if (entry === "image") onImage?.();
        if (entry === "ask") onAsk?.();
        if (entry === "draw") onDraw?.();
    }

    return (
        <>
            <TriggerMenu
                editor={adapter}
                triggers={[{ char: "/", items: matching, spaces: 1 }]}
                onSelect={(value, details) => {
                    details.preventDefault();
                    choose(value as Entry, details.match);
                }}
            >
                <TriggerMenuContent aria-label={t("editor.insert")} sideOffset={6}>
                    <TriggerMenuEmpty>{t("editor.noBlock")}</TriggerMenuEmpty>
                    <TriggerMenuList>
                        {({ items }) =>
                            (items as TriggerMenuDataItem[]).map(({ value, label }) => {
                                const { icon, typed } = looks[value as Entry];
                                return (
                                    <TriggerMenuItem key={value} value={value} label={label}>
                                        <Icon name={icon} />
                                        {label}
                                        {typed && (
                                            <span
                                                aria-hidden="true"
                                                className="ms-auto font-mono text-[13px] text-muted"
                                            >
                                                {typed}
                                            </span>
                                        )}
                                    </TriggerMenuItem>
                                );
                            })
                        }
                    </TriggerMenuList>
                </TriggerMenuContent>
            </TriggerMenu>
            {editor.schema.nodes.table && (
                <TableSize editor={editor} open={sizing} onClose={() => setSizing(false)} />
            )}
        </>
    );
}
