import { useEffect, useEffectEvent, useRef, type RefObject } from "react";
import { EditorContent, type Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { SelectionMenu } from "@/components/common/rich-text/selection-menu";
import { SlashMenu } from "@/components/common/rich-text/slash-menu";
import { TagMenu } from "@/components/common/rich-text/tag-menu";
import { TOUCH, useMedia } from "@/libs/use-media";
import { BlockHandle } from "./block-handle";
import { bringTo } from "./bring-to";
import { Changes } from "./changes";
import { FoldToggles } from "./fold-toggles";
import { unfoldAt } from "./folds";
import { ImageMenu } from "./image-menu";
import { addImages } from "./image-uploads";
import { Gaps, SettleIssue } from "./settle-issue";
import { gapOf, piecesOf, useReview } from "./review";
import { TableHandles } from "./table-handles";
import type { Desk } from "./use-desk";

/** Scrolls to the open issue, or to the current change, each time one is asked for. */
function useReveal(editor: Editor, scroller: RefObject<HTMLElement | null>) {
    const { active, current, reveal, open, changes } = useReview(editor);
    const show = useEffectEvent(() => {
        const issue = open.find(({ id }) => id === active);
        if (issue) {
            unfoldAt(editor, (gapOf(editor.state.doc, issue) ?? issue.from + 1) - 1);
            return bringTo(scroller.current, piecesOf(editor, issue.id)[0]);
        }
        const change = changes.find(({ id }) => id === current);
        if (!change) return;
        // What is added stands after the last line of its section, so on the edge of it.
        unfoldAt(editor, change.added && !change.swaps ? change.from - 1 : change.from);
        const id = CSS.escape(change.id);
        bringTo(
            scroller.current,
            editor.view.dom.querySelector(`[data-change="${id}"], [data-host="${id}"]`),
        );
    });
    useEffect(() => {
        if (reveal) show();
    }, [reveal]);
}

/** The text itself, with its handles and menus. */
export function DocumentColumn({
    desk,
    scroller,
    onAsk,
    onDraw,
}: {
    desk: Desk;
    scroller: RefObject<HTMLElement | null>;
    /** Asks the assistant about what is selected. */
    onAsk: () => void;
    /** Asks the assistant for an image. */
    onDraw: () => void;
}) {
    const { editor, editable, settleEdits } = desk;
    const column = useRef<HTMLDivElement>(null);
    const picker = useRef<HTMLInputElement>(null);
    const { t } = useTranslation();
    const touch = useMedia(TOUCH);
    useReveal(editor, scroller);
    return (
        // Centred, but never over the outline's marks: the handles stand at its very edge.
        <div
            ref={column}
            className="relative ms-[max(3rem,calc(50%-29rem))] max-w-232 min-w-0 ps-18 pe-14 pt-11 max-md:ms-0 max-md:px-5! max-md:pt-7 @max-3xl:pe-8"
        >
            <EditorContent editor={editor} />
            {editable && (
                <>
                    <BlockHandle editor={editor} column={column} onAsk={onAsk} />
                    <TableHandles editor={editor} column={column} />
                    <input
                        ref={picker}
                        type="file"
                        accept="image/*"
                        multiple
                        hidden
                        aria-label={t("editor.blocks.image")}
                        onChange={({ currentTarget }) => {
                            addImages(editor, [...(currentTarget.files ?? [])]);
                            currentTarget.value = "";
                        }}
                    />
                    <SlashMenu
                        editor={editor}
                        onAsk={onAsk}
                        onDraw={onDraw}
                        onImage={() => picker.current?.click()}
                    />
                    <TagMenu editor={editor} />
                    <SelectionMenu editor={editor} scroller={scroller} onAsk={onAsk} bar={touch} />
                    <ImageMenu editor={editor} scroller={scroller} onAsk={onAsk} />
                </>
            )}
            <FoldToggles editor={editor} />
            <Changes editor={editor} onSettle={settleEdits} />
            <Gaps editor={editor} />
            <SettleIssue desk={desk} />
        </div>
    );
}
