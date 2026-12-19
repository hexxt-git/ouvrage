import type { ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { OpenOffer } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Icon } from "@ouvrage/ui/icon";
import { openChat } from "@/components/editor/document-view";
import { DocumentIcon } from "@/components/projects/document-icon";
import { requestKey, unsent } from "@/libs/unsent";
import { RichTextLine } from "./rich-text/rich-text-view";

/** Something the agent offers to do. Nothing happens before the button is pressed. */
export function OfferRow({
    icon,
    title,
    note,
    detail,
    action,
    done,
    disabled,
    onPress,
}: {
    icon: ReactNode;
    title: string;
    /** On a line of its own under the title. */
    note?: string;
    /** What goes with it, as Markdown. */
    detail?: string;
    action: string;
    /** Says that it was done, in the button's place. */
    done?: string | false;
    disabled?: boolean;
    onPress: () => void;
}) {
    return (
        <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-table-line py-2.5 ps-3.5 pe-2.5 last:border-b-0">
            <span className="flex shrink-0 text-ink-soft">{icon}</span>
            <span className="flex min-w-0 flex-[999_1_11rem] flex-col">
                <span className="text-sm leading-5 font-semibold text-pretty wrap-anywhere text-ink">
                    {title}
                </span>
                {note && <span className="text-[13px] leading-4.5 font-medium text-muted">{note}</span>}
                {detail && (
                    <span
                        className="line-clamp-3 pt-0.5 font-sans text-sm leading-5 text-ink-soft"
                        title={detail}
                    >
                        <RichTextLine markdown={detail} />
                    </span>
                )}
            </span>
            {done ? (
                <span className="ms-auto flex h-8 items-center gap-1.5 px-2 text-sm font-medium text-muted">
                    <Icon name="check" className="size-3.5" />
                    {done}
                </span>
            ) : (
                <Button
                    variant="outline"
                    disabled={disabled}
                    onClick={onPress}
                    className="ms-auto h-8 px-3 text-sm tracking-normal"
                >
                    {action}
                </Button>
            )}
        </li>
    );
}

/** Goes to a document, with a request written in its chat for the person to send. */
export function OpenDocumentOffer({ offer: { document, prompt } }: { offer: OpenOffer }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <OfferRow
            icon={<DocumentIcon kind={document.kind} className="size-6" />}
            title={document.title}
            note={document.project.name}
            detail={prompt}
            action={t("offers.open")}
            onPress={() => {
                if (prompt) {
                    unsent.write(requestKey(document.id), { text: prompt });
                    openChat();
                }
                void navigate({
                    to: "/projects/$id/documents/$documentId",
                    params: { id: document.project.id, documentId: document.id },
                });
            }}
        />
    );
}
