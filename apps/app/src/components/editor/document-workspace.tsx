import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@ouvrage/ui/button";
import { IconButton } from "@ouvrage/ui/icon-button";
import { requestKey, unsent } from "@/libs/unsent";
import { Resizable, ResizableHandle, ResizablePanel } from "@ouvrage/ui/resizable";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Loading } from "@/components/common/loading";
import { PHONE, TOUCH, useMedia } from "@/libs/use-media";
import { AssistantPanel } from "./assistant-panel";
import { DocumentColumn } from "./document-column";
import { DetailsStrip } from "./document-details";
import { useChat } from "./document-view";
import { FindBar } from "./find-bar";
import { Outline, SectionsButton } from "./outline";
import { useReview } from "./review";
import { TouchBar } from "./touch-bar";
import type { Desk } from "./use-desk";

const CHAT = { id: "document-chat", defaultSize: 32, minSize: "300px", maxSize: 50 } as const;
const TEXT = { id: "document-text", minSize: 40 } as const;
const stripClass = "flex h-11.5 shrink-0 items-center gap-1 border-b border-table-line bg-raised px-2.5";

/** The chat, then the document under its settings. Issues and proposed changes are in the text itself. */
export function DocumentWorkspace({ desk }: { desk: Desk }) {
    const { t } = useTranslation();
    const scroller = useRef<HTMLDivElement>(null);
    const { editor, document } = desk;
    const chat = useChat(unsent.read(requestKey(document.id)) !== null);
    const { open } = useReview(editor);
    const phone = useMedia(PHONE);
    const touch = useMedia(TOUCH);
    const askAbout = (draw?: boolean) => {
        chat.show(true);
        desk.askAbout(draw);
    };
    return (
        <div className="relative flex min-h-0 flex-1">
            <Resizable autoSaveId="document" className="flex-1">
                {chat.beside && (
                    <ResizablePanel {...CHAT} className="flex flex-col">
                        <AssistantPanel desk={desk} />
                    </ResizablePanel>
                )}
                {chat.beside && <ResizableHandle aria-label={t("editor.resizeChat")} />}
                <ResizablePanel {...TEXT} className="flex flex-col">
                    <div className={stripClass}>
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
                        {(phone || touch) && <SectionsButton editor={editor} scroller={scroller} />}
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
                        {!phone && !touch && <Outline editor={editor} scroller={scroller} />}
                        <FindBar editor={editor} scroller={scroller} />
                    </div>
                    {touch && desk.editable && <TouchBar editor={editor} onAsk={() => askAbout()} />}
                </ResizablePanel>
            </Resizable>
            {chat.covering && (
                <div className="absolute inset-y-0 start-0 z-20 flex w-full max-w-104 flex-col border-e border-table-line bg-surface max-md:max-w-none max-md:border-e-0">
                    <AssistantPanel desk={desk} onClose={() => chat.show(false)} />
                </div>
            )}
        </div>
    );
}

/** The same two panels, as wide as they were left, while the document is on its way. */
export function WorkspaceSkeleton() {
    const { t } = useTranslation();
    const { beside } = useChat(false);
    return (
        <Loading className="-mx-page -mb-page flex min-h-0 flex-1">
            <Resizable autoSaveId="document" className="flex-1">
                {beside && (
                    <ResizablePanel {...CHAT} className="flex flex-col gap-5 p-4">
                        <Skeleton className="h-14 w-3/5 self-end rounded-card" />
                        <Skeleton className="h-40 w-11/12 rounded-card" />
                        <Skeleton className="mt-auto h-14 rounded-card" />
                    </ResizablePanel>
                )}
                {beside && <ResizableHandle aria-label={t("editor.resizeChat")} />}
                <ResizablePanel {...TEXT} className="@container-[size] flex flex-col">
                    <div className={stripClass}>
                        <Skeleton className="ms-1.5 h-6 w-2/3" />
                    </div>
                    <div className="ms-[max(3rem,calc(50%-29rem))] flex max-w-232 flex-col gap-4 overflow-hidden ps-18 pe-14 pt-11 max-md:ms-0 max-md:px-5! max-md:pt-7 @max-3xl:pe-8">
                        <Skeleton className="mb-5 h-12 w-3/4" />
                        <Skeleton className="h-8 w-2/5" />
                        <Skeleton className="mb-5 h-28" />
                        <Skeleton className="h-8 w-1/3" />
                        <Skeleton className="h-40" />
                    </div>
                </ResizablePanel>
            </Resizable>
        </Loading>
    );
}
