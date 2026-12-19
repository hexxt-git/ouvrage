import { useRef, type ReactNode } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { ariaKeyshortcuts, formatShortcut } from "@ui-sdk/react/shortcuts";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "@ouvrage/ui/menu";
import { barAnchor } from "@ouvrage/ui/popup";
import { Toolbar, ToolbarButton, ToolbarSeparator, ToolbarToggle } from "@ouvrage/ui/toolbar";
import { blockAt, BLOCKS, blocksIn, type BlockName } from "./blocks";
import { askForLink, canLink, MARKS } from "./selection-menu";

const LISTS = ["bullets", "numbers", "checklist", "quote"] as const;
/** What the menu of a page turns a line into; the lists have buttons. */
const TITLES: BlockName[] = ["text", "title", "heading", "subheading", "minor"];
const buttonClass = "size-8 px-0 pointer-coarse:size-10";

/**
 * Always over a field people write in: how the text looks, and the lists. A `page` also has titles. On a phone it is
 * one line that scrolls.
 */
export function FormatBar({
    editor,
    before,
    className,
}: {
    editor: Editor;
    /** Buttons that come first. */
    before?: ReactNode;
    className?: string;
}) {
    const { t } = useTranslation();
    const titles = useRef<HTMLButtonElement>(null);
    const state = useEditorState({
        editor,
        selector: ({ editor }) => ({
            block: blockAt(editor),
            bold: editor.isActive("bold"),
            italic: editor.isActive("italic"),
            strike: editor.isActive("strike"),
            isLink: editor.isActive("link"),
            canLink: canLink(editor),
        }),
    });
    const offered = blocksIn(editor.schema);
    const title = offered.includes("title") && (TITLES.includes(state.block) ? state.block : "text");
    return (
        // A press must not take the selection, and with it what the buttons act on.
        <Toolbar
            aria-label={t("editor.formatting")}
            onMouseDown={(event) => event.preventDefault()}
            className={cn(
                "w-full shrink-0 flex-wrap max-md:flex-nowrap max-md:overflow-x-auto max-md:scrollbar-none max-md:*:shrink-0 rounded-none border-0 border-b border-table-line bg-transparent px-2 py-1 shadow-none",
                className,
            )}
        >
            {before}
            {title && (
                <>
                    <Menu>
                        <ToolbarButton
                            ref={titles}
                            render={<MenuTrigger />}
                            aria-label={t("editor.turnInto", { name: t(`editor.blocks.${title}`) })}
                            className="h-8 gap-1 ps-2.5 pe-1.5"
                        >
                            {t(`editor.blocks.${title}`)}
                            <Icon name="chevron-down" className="size-4 text-muted" />
                        </ToolbarButton>
                        <MenuContent
                            align="start"
                            anchor={barAnchor(() => titles.current)}
                            className="min-w-48"
                        >
                            <MenuRadioGroup
                                value={title}
                                onValueChange={(value) =>
                                    BLOCKS[value as BlockName].turn(editor.chain().focus()).run()
                                }
                            >
                                {TITLES.map((name) => (
                                    <MenuRadioItem key={name} value={name} closeOnSelect className="min-h-9">
                                        <Icon name={BLOCKS[name].icon} />
                                        {t(`editor.blocks.${name}`)}
                                    </MenuRadioItem>
                                ))}
                            </MenuRadioGroup>
                        </MenuContent>
                    </Menu>
                    <ToolbarSeparator />
                </>
            )}
            {MARKS.map(([name, keys, toggle]) =>
                name === "code" ? null : (
                    <ToolbarToggle
                        key={name}
                        aria-label={t(`editor.marks.${name}`)}
                        aria-keyshortcuts={ariaKeyshortcuts(keys)}
                        title={`${t(`editor.marks.${name}`)} (${formatShortcut(keys)})`}
                        pressed={state[name]}
                        onPressedChange={() => toggle(editor)}
                        className={buttonClass}
                    >
                        <Icon name={name} />
                    </ToolbarToggle>
                ),
            )}
            <ToolbarSeparator />
            {LISTS.map((name) => {
                const { icon, shortcut, turn } = BLOCKS[name];
                return (
                    <ToolbarToggle
                        key={name}
                        aria-label={t(`editor.blocks.${name}`)}
                        aria-keyshortcuts={ariaKeyshortcuts(shortcut)}
                        title={`${t(`editor.blocks.${name}`)} (${formatShortcut(shortcut)})`}
                        pressed={state.block === name}
                        onPressedChange={(on) => {
                            const chain = editor.chain().focus();
                            (on ? turn(chain) : BLOCKS.text.turn(chain)).run();
                        }}
                        className={buttonClass}
                    >
                        <Icon name={icon} />
                    </ToolbarToggle>
                );
            })}
            <ToolbarSeparator />
            <ToolbarButton
                aria-label={t("editor.marks.link")}
                aria-keyshortcuts={ariaKeyshortcuts("mod+k")}
                title={`${t("editor.marks.link")} (${formatShortcut("mod+k")})`}
                disabled={!state.canLink}
                onClick={() => askForLink(editor)}
                className={cn(buttonClass, state.isLink && "bg-brand text-ink")}
            >
                <Icon name="link" />
            </ToolbarButton>
        </Toolbar>
    );
}
