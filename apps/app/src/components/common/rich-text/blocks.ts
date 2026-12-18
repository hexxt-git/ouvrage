import type { ChainedCommands, Editor } from "@tiptap/react";
import type { Schema } from "@tiptap/pm/model";
import type { IconName } from "@ouvrage/ui/icon";

type Block = {
    /** What an editor must know for it. */
    node: string;
    icon: IconName;
    /** The keys that do the same, as ui-sdk writes them, and the Markdown. */
    shortcut?: string;
    typed?: string;
    /** Only offered in a document, not in a field. */
    page?: boolean;
    turn: (chain: ChainedCommands) => ChainedCommands;
};

const heading = (level: 1 | 2 | 3 | 4) => ({
    node: "heading",
    icon: `heading-${level}` as const,
    shortcut: `mod+alt+${level}`,
    typed: "#".repeat(level),
    turn: (chain: ChainedCommands) => chain.clearNodes().setHeading({ level }),
});

/** What a line can be turned into. `clearNodes` first takes it out of the list or quote it is in. */
export const BLOCKS = {
    text: { node: "paragraph", icon: "text", shortcut: "mod+alt+0", turn: (chain) => chain.clearNodes() },
    title: heading(1),
    heading: heading(2),
    subheading: heading(3),
    minor: heading(4),
    bullets: {
        node: "bulletList",
        icon: "list-bullet",
        shortcut: "mod+shift+8",
        typed: "-",
        turn: (chain) => chain.clearNodes().toggleBulletList(),
    },
    numbers: {
        node: "orderedList",
        icon: "list-number",
        shortcut: "mod+shift+7",
        typed: "1.",
        turn: (chain) => chain.clearNodes().toggleOrderedList(),
    },
    checklist: {
        node: "taskList",
        icon: "list-check",
        shortcut: "mod+shift+9",
        typed: "[ ]",
        turn: (chain) => chain.clearNodes().toggleTaskList(),
    },
    quote: {
        node: "blockquote",
        icon: "quote",
        shortcut: "mod+shift+b",
        typed: ">",
        turn: (chain) => chain.clearNodes().setBlockquote(),
    },
    callout: {
        node: "blockquote",
        icon: "callout",
        page: true,
        turn: (chain) =>
            chain.clearNodes().setBlockquote().updateAttributes("blockquote", { callout: "note" }),
    },
    code: {
        node: "codeBlock",
        icon: "code-block",
        shortcut: "mod+alt+c",
        typed: "```",
        page: true,
        turn: (chain) => chain.clearNodes().setCodeBlock(),
    },
} as const satisfies Record<string, Block>;

export type BlockName = keyof typeof BLOCKS;

/** What can only be added, from the / menu. */
export const INSERTS = {
    table: { node: "table", icon: "table", typed: "| |" },
    image: { node: "image", icon: "image" },
    divider: { node: "horizontalRule", icon: "divider", typed: "---" },
} as const satisfies Record<string, Omit<Block, "turn">>;

export type InsertName = keyof typeof INSERTS;

const known = <Name extends string>(blocks: Record<Name, Omit<Block, "turn">>, { nodes }: Schema) =>
    (Object.keys(blocks) as Name[]).filter(
        (name) => nodes[blocks[name].node] && (!blocks[name].page || nodes.table),
    );
export const blocksIn = (schema: Schema) => known<BlockName>(BLOCKS, schema);
export const insertsIn = (schema: Schema) => known<InsertName>(INSERTS, schema);

const HEADINGS = ["title", "heading", "subheading", "minor"] as const;

/** What the selection is in, the innermost container first. */
export function blockAt(editor: Editor): BlockName {
    const level = HEADINGS.findIndex((_, at) => editor.isActive("heading", { level: at + 1 }));
    if (level >= 0) return HEADINGS[level]!;
    if (editor.isActive("codeBlock")) return "code";
    if (editor.isActive("taskList")) return "checklist";
    if (editor.isActive("bulletList")) return "bullets";
    if (editor.isActive("orderedList")) return "numbers";
    if (editor.isActive("blockquote"))
        return editor.getAttributes("blockquote").callout ? "callout" : "quote";
    return "text";
}
