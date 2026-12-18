import { TextSelection } from "@tiptap/pm/state";
import { Extension, InputRule, type Editor } from "@tiptap/react";
import { readCallout, tagTarget } from "@ouvrage/shared";

const LINK = /(?<!!)\[([^\]\n]+)\]\(([^()\s]+)\)$/;
const ROW = /^\|(.+)\|\s*$/;

const inside = ({ state }: Editor, name: string) => {
    const { $from } = state.selection;
    for (let depth = $from.depth; depth > 0; depth--) if ($from.node(depth).type.name === name) return depth;
    return 0;
};

/** A line like `| a | b |` becomes a table's header, with a row under it to write in. */
function startTable(editor: Editor) {
    const { schema, selection, tr } = editor.state;
    const { table, tableRow, tableHeader, tableCell, paragraph } = schema.nodes;
    const { $from, empty } = selection;
    const written = empty && $from.parent.type === paragraph && ROW.exec($from.parent.textContent)?.[1];
    if (!written || !table || $from.parentOffset < $from.parent.content.size || inside(editor, "table"))
        return false;
    const titles = written.split(/(?<!\\)\|/).map((title) => title.trim().replaceAll("\\|", "|"));
    const cell = (type: typeof tableCell, text: string) =>
        type!.create(null, paragraph!.create(null, text ? schema.text(text) : null));
    const header = tableRow!.create(
        null,
        titles.map((title) => cell(tableHeader, title)),
    );
    const row = tableRow!.create(
        null,
        titles.map(() => cell(tableCell, "")),
    );
    const at = $from.before();
    tr.replaceWith(at, $from.after(), table.create(null, [header, row]));
    tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1 + header.nodeSize + 2)));
    editor.view.dispatch(tr.scrollIntoView());
    return true;
}

/** Takes the style off a line when Backspace is pressed at its start, before anything is joined or deleted. */
function dropStyle(editor: Editor) {
    const { $from, empty } = editor.state.selection;
    if (!empty || $from.parentOffset > 0) return false;
    const { type, textContent } = $from.parent;
    if (type.name === "heading" || (type.name === "codeBlock" && !textContent))
        return editor.commands.setParagraph();
    const quote = inside(editor, "blockquote");
    if (!quote || quote !== $from.depth - 1 || $from.index(quote) > 0) return false;
    if ($from.node(quote).attrs.callout)
        return editor.commands.updateAttributes("blockquote", { callout: null });
    return editor.commands.lift("blockquote");
}

/** The Markdown people type that Tiptap doesn't turn into what it says by itself. */
export const TypedMarkdown = Extension.create({
    name: "typedMarkdown",
    priority: 500,
    addInputRules() {
        const { editor } = this;
        const { marks, nodes } = editor.schema;
        return [
            new InputRule({
                find: LINK,
                handler: ({ state: { tr, schema }, range, match: [, text, href] }) => {
                    const address =
                        /^[a-z][a-z\d+.-]*:/i.test(href!) || tagTarget(href!) ? href! : `https://${href}`;
                    if (!/^(?:https?|mailto|tel|person|project|document|knowledge):/i.test(address))
                        return null;
                    tr.replaceWith(
                        range.from,
                        range.to,
                        schema.text(text!, [marks.link!.create({ href: address })]),
                    );
                    tr.removeStoredMark(marks.link!);
                },
            }),
            new InputRule({
                find: /^\[!([a-z]+)\]\s$/i,
                handler: ({ state: { tr }, range, match }) => {
                    const said = readCallout(match[0].trim());
                    const depth = inside(editor, "blockquote");
                    if (!said || !depth || !nodes.blockquote?.spec.attrs?.callout) return null;
                    tr.delete(range.from, range.to).setNodeAttribute(
                        tr.doc.resolve(range.from).before(depth),
                        "callout",
                        said.callout,
                    );
                },
            }),
            new InputRule({
                find: /^\[([ xX]?)\]\s$/,
                handler: ({ chain, range, match: [, box] }) => {
                    if (!inside(editor, "listItem") || !nodes.taskList) return null;
                    const done = /x/i.test(box!);
                    chain()
                        .deleteRange(range)
                        .toggleTaskList()
                        .updateAttributes("taskItem", { checked: done })
                        .run();
                },
            }),
        ];
    },
    addKeyboardShortcuts() {
        const { editor } = this;
        const item = () =>
            inside(editor, "taskItem") > inside(editor, "listItem") ? "taskItem" : "listItem";
        const inList = () => inside(editor, "listItem") + inside(editor, "taskItem") > 0;
        return {
            Enter: () => startTable(editor),
            Backspace: () => dropStyle(editor),
            "Mod-]": () => inList() && (editor.commands.sinkListItem(item()), true),
            "Mod-[": () => inList() && (editor.commands.liftListItem(item()), true),
        };
    },
});
