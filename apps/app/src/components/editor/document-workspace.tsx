import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@ouvrage/ui/button";
import { IconButton } from "@ouvrage/ui/icon-button";
import { Resizable, ResizableHandle, ResizablePanel } from "@ouvrage/ui/resizable";
import { AssistantPanel } from "./assistant-panel";
import { ChangesBar } from "./changes";
import { DocumentColumn } from "./document-column";
import { DetailsStrip } from "./document-details";
import { useChat } from "./document-view";
import { FindBar } from "./find-bar";
import { Outline } from "./outline";
import { useReview } from "./review";
import type { Desk } from "./use-desk";

/** The chat, then the document under its settings. Issues and proposed changes are in the text itself. */
export function DocumentWorkspace({ desk }: { desk: Desk }) {
    const { t } = useTranslation();
    const scroller = useRef<HTMLDivElement>(null);
    const chat = useChat();
    const { editor } = desk;
    const { open } = useReview(editor);
    const askAbout = (draw?: boolean) => {
        chat.show(true);
        desk.askAbout(draw);
    };
    return (
        <div className="relative flex min-h-0 flex-1">
            <Resizable autoSaveId="document" className="flex-1">
                {chat.beside && (
                    <ResizablePanel
                        id="document-chat"
                        defaultSize={32}
                        minSize="300px"
                        maxSize={50}
                        className="flex flex-col"
                    >
                        <AssistantPanel desk={desk} />
                    </ResizablePanel>
                )}
                {chat.beside && <ResizableHandle aria-label={t("editor.resizeChat")} />}
                <ResizablePanel id="document-text" minSize={40} className="flex flex-col">
                    <div className="flex h-11.5 shrink-0 items-center gap-1 border-b border-table-line bg-raised px-2.5">
                        <IconButton
                            icon="chat"
                            iconClassName="size-5"
                            label={t(chat.open ? "editor.hideAssistant" : "editor.showAssistant")}
                            aria-pressed={chat.open}
                            className="size-8 aria-pressed:text-ink"
                            onClick={() => chat.show(!chat.open)}
                        />
                        {!chat.open && open.length > 0 && (
                            <Button
                                variant="ghost"
                                className="h-8 shrink-0 px-2.5 text-sm tracking-normal tabular-nums"
                                onClick={() => chat.show(true)}
                            >
                                {t("editor.issues", { count: open.length })}
                            </Button>
                        )}
                        <DetailsStrip desk={desk} />
                    </div>
                    <div className="relative flex min-h-0 min-w-0 flex-1">
                        <div
                            ref={scroller}
                            className="@container-[size] relative min-w-0 flex-1 overflow-y-auto"
                        >
                            <DocumentColumn
                                desk={desk}
                                scroller={scroller}
                                onAsk={() => askAbout()}
                                onDraw={() => askAbout(true)}
                            />
                        </div>
                        <Outline editor={editor} scroller={scroller} />
                        <FindBar editor={editor} scroller={scroller} />
                        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center">
                            <ChangesBar editor={editor} onSettle={desk.settleEdits} />
                        </div>
                    </div>
                </ResizablePanel>
            </Resizable>
            {chat.covering && (
                <div className="absolute inset-y-0 start-0 z-20 flex w-full max-w-104 flex-col border-e border-table-line bg-surface">
                    <AssistantPanel desk={desk} onClose={() => chat.show(false)} />
                </div>
            )}
        </div>
    );
}
