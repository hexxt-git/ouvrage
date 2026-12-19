import { useEditorState, type Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { cn } from "@ouvrage/ui/cn";
import { Icon } from "@ouvrage/ui/icon";
import { ToolbarButton, ToolbarSeparator } from "@ouvrage/ui/toolbar";
import { FormatBar } from "@/components/common/rich-text/format-bar";
import { addBelow, askForMenu } from "./block-handle";
import { selectedBlocks } from "./block-moves";

const buttonClass = "size-8 px-0 pointer-coarse:size-10";

/** What the handles beside the text and the bar over a selection do, under the text while a finger writes in it. */
export function TouchBar({ editor, onAsk }: { editor: Editor; onAsk: () => void }) {
    const { t } = useTranslation();
    const writing = useEditorState({ editor, selector: ({ editor }) => editor.isFocused });
    return (
        // Never `display: none`: its menus take the focus, and would go with it.
        <div
            className={cn(
                "shrink-0 bg-surface",
                writing ? "border-t border-table-line" : "h-0 overflow-hidden",
            )}
        >
            <FormatBar
                editor={editor}
                className="border-b-0"
                before={
                    <>
                        <ToolbarButton
                            aria-label={t("editor.addBelow")}
                            className={buttonClass}
                            onClick={() => {
                                const blocks = selectedBlocks(editor.state);
                                if (blocks) addBelow(editor, blocks.from);
                            }}
                        >
                            <Icon name="add" />
                        </ToolbarButton>
                        <ToolbarButton
                            aria-label={t("editor.blockMenu")}
                            className={buttonClass}
                            onClick={() => askForMenu(editor)}
                        >
                            <Icon name="more" />
                        </ToolbarButton>
                        <ToolbarButton
                            aria-label={t("editor.askChange")}
                            className={buttonClass}
                            onClick={onAsk}
                        >
                            <Icon name="chat" />
                        </ToolbarButton>
                        <ToolbarSeparator />
                    </>
                }
            />
        </div>
    );
}
