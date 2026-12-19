import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { buttonClass } from "@ouvrage/ui/button";
import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from "@ouvrage/ui/dialog";
import { FileIcon } from "@ouvrage/ui/file-icon";
import { IconButton } from "@ouvrage/ui/icon-button";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { localeOf } from "@/i18n";
import { useTRPC } from "@/trpc";
import { EntryText } from "@/components/knowledge/entry-page";
import { SourceText } from "@/components/knowledge/source-page";
import { SourceIcon, SourceKind } from "@/components/knowledge/source-parts";
import { DocumentIcon } from "@/components/projects/document-icon";
import { Loading } from "./loading";
import { PreviewContext, type Previewed } from "./rich-text/preview-context";
import { RichTextView, TargetLink } from "./rich-text/rich-text-view";

type Frame = {
    target: Previewed;
    /** Closes it, or goes back to what led here. */
    onBack: (() => void) | undefined;
    onClose: () => void;
};

/** Shows what a link in a text leads to, over the page: a document, a file, a note or an entry. */
export function PreviewProvider({ children }: { children: ReactNode }) {
    const [open, setOpen] = useState(false);
    /** What was opened, each from the one before. */
    const [trail, setTrail] = useState<Previewed[]>([]);
    const target = trail.at(-1);
    const show = (next: Previewed) => {
        setTrail(open ? [...trail, next] : [next]);
        setOpen(true);
    };
    const frame = {
        onBack: trail.length > 1 ? () => setTrail(trail.slice(0, -1)) : undefined,
        onClose: () => setOpen(false),
    };
    return (
        <PreviewContext value={show}>
            {children}
            <Dialog open={open} onOpenChange={(next) => setOpen(next)}>
                <DialogBackdrop />
                <DialogContent className="h-[min(48rem,calc(100dvh-3rem))] w-[min(54rem,calc(100vw-2rem))] gap-0 overflow-hidden p-0 text-start sheet:gap-0 sheet:px-0">
                    {target?.type === "document" && (
                        <DocumentPreview key={target.id} {...frame} target={target} />
                    )}
                    {target?.type === "knowledge" &&
                        (target.origin === "company" ? (
                            <SourcePreview key={target.id} {...frame} target={target} />
                        ) : (
                            <EntryPreview key={target.id} {...frame} target={target} />
                        ))}
                </DialogContent>
            </Dialog>
        </PreviewContext>
    );
}

/** Its name and the way to its page, over the text, which scrolls. */
function Previewing({
    target,
    onBack,
    onClose,
    icon,
    title,
    about,
    missing,
    children,
}: Frame & {
    icon: ReactNode;
    /** Undefined while it loads. */
    title: string | undefined;
    about: ReactNode;
    /** Said in place of everything when there is no such thing any more. */
    missing: string | false;
    children: ReactNode;
}) {
    const { t } = useTranslation();
    return (
        <>
            <header className="flex shrink-0 items-center gap-3.5 border-b border-table-line py-3.5 ps-6 pe-4 max-md:gap-2.5 max-md:ps-4 max-md:pe-2">
                {onBack && (
                    <IconButton
                        icon="chevron-down"
                        iconClassName="rotate-90 rtl:-rotate-90"
                        label={t("common.back")}
                        className="-ms-2"
                        onClick={onBack}
                    />
                )}
                {!missing && (title === undefined ? <Skeleton className="h-10 w-8" /> : icon)}
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <DialogTitle className="truncate text-[17px] leading-6">
                        {missing || title || (
                            <>
                                <span className="sr-only">{t("common.loading")}</span>
                                <Skeleton className="h-6 w-60" />
                            </>
                        )}
                    </DialogTitle>
                    {title !== undefined && (
                        <p className="truncate font-display text-sm leading-5 font-medium text-muted">
                            {about}
                        </p>
                    )}
                </div>
                {!missing && (
                    <TargetLink target={target} className={buttonClass("outline", "md", "shrink-0")}>
                        {t("preview.open")}
                    </TargetLink>
                )}
                <IconButton
                    icon="add"
                    iconClassName="rotate-45"
                    label={t("common.close")}
                    onClick={onClose}
                />
            </header>
            <div className="relative min-h-0 flex-1 overflow-y-auto px-6 py-7 max-md:px-4 max-md:py-5">
                <div className="mx-auto flex max-w-[44rem] flex-col gap-6">
                    {!missing && title === undefined ? (
                        <Loading className="flex flex-col gap-4">
                            <Skeleton className="h-14" />
                            <Skeleton className="mt-4 h-8 w-60" />
                            <Skeleton className="h-40" />
                        </Loading>
                    ) : (
                        children
                    )}
                </div>
            </div>
        </>
    );
}

type Of<Type> = Omit<Frame, "target"> & { target: Extract<Previewed, { type: Type }> };

function DocumentPreview(frame: Of<"document">) {
    const { t } = useTranslation();
    const { data, isError } = useQuery(useTRPC().documents.get.queryOptions({ id: frame.target.id }));
    return (
        <Previewing
            {...frame}
            icon={data && <DocumentIcon kind={data.kind} />}
            title={data?.title}
            about={data && `${t(`documentKinds.${data.kind}`)} · ${data.project.name}`}
            missing={isError && !data && t("editor.notFound")}
        >
            {/* Its title is over it already. */}
            {data && <RichTextView page markdown={data.markdown.replace(/^\s*# .*\n/, "")} />}
        </Previewing>
    );
}

function SourcePreview(frame: Of<"knowledge">) {
    const { t } = useTranslation();
    const { id } = frame.target;
    const { data, isError } = useQuery(useTRPC().knowledge.source.queryOptions({ id }));
    return (
        <Previewing
            {...frame}
            icon={data && <SourceIcon file={data.file} />}
            title={data?.title}
            about={data && <SourceKind file={data.file} />}
            missing={isError && !data && t("knowledge.notFound")}
        >
            {data?.stored && data.file?.mime.startsWith("image/") && <Picture id={id} name={data.title} />}
            {data && <SourceText source={data} />}
        </Previewing>
    );
}

/** The image itself, over what the agent read in it. */
function Picture({ id, name }: { id: string; name: string }) {
    // Its address only lasts a few minutes.
    const { data, isPending } = useQuery(
        useTRPC().knowledge.file.queryOptions({ id }, { staleTime: 0, gcTime: 0 }),
    );
    if (isPending) return <Skeleton className="h-72 rounded-card" />;
    return (
        data && (
            <img
                src={data.url}
                alt={name}
                className="max-h-96 max-w-full self-center rounded-card border border-table-line object-contain"
            />
        )
    );
}

function EntryPreview(frame: Of<"knowledge">) {
    const { t, i18n } = useTranslation();
    const { data, isError } = useQuery(
        useTRPC().knowledge.entry.queryOptions({
            id: frame.target.id,
            locale: localeOf(i18n.resolvedLanguage),
        }),
    );
    return (
        <Previewing
            {...frame}
            icon={<FileIcon glyph="book" />}
            title={data?.title}
            about={data && `Ouvrage · ${t(`knowledge.areas.${data.area}`)}`}
            missing={isError && !data && t("knowledge.entryNotFound")}
        >
            {data && <EntryText entry={data} />}
        </Previewing>
    );
}
