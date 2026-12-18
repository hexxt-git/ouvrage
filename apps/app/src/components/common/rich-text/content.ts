import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableCell, TableHeader, TableKit } from "@tiptap/extension-table";
import { Plugin } from "@tiptap/pm/state";
import { Extension, getSchema, Node } from "@tiptap/react";
import StarterKit, { type StarterKitOptions } from "@tiptap/starter-kit";
import { CALLOUTS, tagTarget } from "@ouvrage/shared";
import { i18n } from "@/i18n";
import { DocumentMarkdown, DocumentMarkdownExtension, markdownOf } from "./document-markdown";
import { Clipboard } from "./clipboard";
import { Image } from "./image";
import { openLink } from "./links";
import { TypedMarkdown } from "./typed-markdown";

const link: StarterKitOptions["link"] = {
    openOnClick: false,
    defaultProtocol: "https",
    isAllowedUri: (url, { defaultValidate }) => tagTarget(url) !== null || defaultValidate(url),
};

const checklists = [
    TaskList,
    TaskItem.configure({
        nested: true,
        a11y: { checkboxLabel: ({ textContent }) => textContent || i18n.t("editor.emptyLine") },
    }),
];

/** Deletes a tag as one thing: half a name tags nobody. */
const TagKeys = Extension.create({
    name: "tagKeys",
    priority: 1000,
    addKeyboardShortcuts() {
        return {
            Backspace: () => {
                const { $from, empty } = this.editor.state.selection;
                const before = $from.nodeBefore;
                const isTag = before?.marks.some(
                    ({ type, attrs }) => type.name === "link" && tagTarget(attrs.href) !== null,
                );
                return (
                    empty &&
                    Boolean(isTag) &&
                    this.editor.commands.deleteRange({ from: $from.pos - before!.nodeSize, to: $from.pos })
                );
            },
        };
    },
});

/** A link opens with the modifier key held, or with a plain press where the text can't be edited. */
const LinkPress = Extension.create({
    name: "linkPress",
    addProseMirrorPlugins() {
        const { editor } = this;
        return [
            new Plugin({
                props: {
                    handleClick(_view, _position, event) {
                        const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
                        const href = link?.getAttribute("href");
                        if (
                            !href ||
                            tagTarget(href) ||
                            (editor.isEditable && !event.metaKey && !event.ctrlKey)
                        )
                            return false;
                        openLink(href);
                        return true;
                    },
                },
            }),
        ];
    },
});

/** A quote that stands out, for something nobody should miss. */
const Callouts = Extension.create({
    name: "callouts",
    addGlobalAttributes: () => [
        {
            types: ["blockquote"],
            attributes: {
                callout: {
                    default: null,
                    parseHTML: (element) =>
                        CALLOUTS.find((name) => name === element.getAttribute("data-callout")) ?? null,
                    renderHTML: ({ callout }) => (callout ? { "data-callout": callout } : {}),
                },
            },
        },
    ],
});

/** GFM's cells hold lines of text: paragraphs and lists, but no headings, quotes or tables. */
const IN_CELLS = "(paragraph | bulletList | orderedList | taskList)+";

/** A column narrower than this, in pixels, can't be read. */
export const COLUMN_MIN = 64;

/** What a document can hold: what Markdown can say, and nothing more. */
export const documentContent = [
    StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        underline: false,
        link,
        dropcursor: { class: "drop-line", color: false, width: 2 },
    }),
    ...checklists,
    TableKit.configure({
        table: { renderWrapper: true, cellMinWidth: COLUMN_MIN },
        tableCell: false,
        tableHeader: false,
    }),
    TableCell.extend({ content: IN_CELLS }),
    TableHeader.extend({ content: IN_CELLS }),
    Callouts,
    Image,
    TagKeys,
    LinkPress,
];

/** Reads Markdown without an editor, for text that is only shown. */
export const markdownReader = new DocumentMarkdown(getSchema(documentContent));

const plainBlocks = { heading: false, horizontalRule: false, underline: false, dropcursor: false } as const;

const OneLine = Node.create({ name: "doc", topNode: true, content: "paragraph" });

/** Refuses what would make the Markdown longer than `max`. */
const MaxLength = Extension.create<{ max: number | undefined }>({
    name: "maxLength",
    addOptions: () => ({ max: undefined }),
    addProseMirrorPlugins() {
        const { max } = this.options;
        const { editor } = this;
        return [
            new Plugin({
                filterTransaction: (tr, state) =>
                    !max ||
                    !tr.docChanged ||
                    tr.doc.content.size <= state.doc.content.size ||
                    markdownOf(editor).write(tr.doc.content.content.slice()).length <= max,
            }),
        ];
    },
});

type Keys = {
    /** What Enter does, when it isn't a new line. */
    onEnter: (() => void) | undefined;
};

/** The form around a field listens to these, so the field must leave them alone. */
const FieldKeys = Extension.create<Keys>({
    name: "fieldKeys",
    addOptions: () => ({ onEnter: undefined }),
    addKeyboardShortcuts() {
        return {
            "Mod-Enter": () => true,
            Enter: () => {
                const { onEnter } = this.options;
                onEnter?.();
                return onEnter !== undefined;
            },
        };
    },
});

/** A document's text without its images, which are stored with documents. */
const pageContent = documentContent.filter(
    (extension) => extension !== Image && extension !== TagKeys && extension !== LinkPress,
);

/** What a field can hold: a document's text without headings and tables, all of it on a `page`, or a single line. */
export const fieldContent = ({
    single,
    page = false,
    max,
    onEnter,
}: { single: boolean; page?: boolean; max?: number } & Keys) => [
    ...(page
        ? pageContent
        : single
          ? [
                OneLine,
                StarterKit.configure({
                    ...plainBlocks,
                    link,
                    document: false,
                    blockquote: false,
                    bulletList: false,
                    orderedList: false,
                    listItem: false,
                    listKeymap: false,
                    codeBlock: false,
                    hardBreak: false,
                    trailingNode: false,
                }),
            ]
          : [StarterKit.configure({ ...plainBlocks, link, trailingNode: false }), ...checklists]),
    TagKeys,
    LinkPress,
    FieldKeys.configure({ onEnter }),
    MaxLength.configure({ max }),
    Clipboard,
    TypedMarkdown,
    DocumentMarkdownExtension,
];
