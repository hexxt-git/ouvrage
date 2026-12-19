import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { DocumentDetails, DocumentStatus, ExportFormat } from "@ouvrage/shared";
import {
    AlertDialog,
    AlertDialogBackdrop,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
} from "@ouvrage/ui/alert-dialog";
import { Button, buttonClass } from "@ouvrage/ui/button";
import { Icon } from "@ouvrage/ui/icon";
import { IconButton } from "@ouvrage/ui/icon-button";
import {
    Menu,
    MenuContent,
    MenuGroup,
    MenuGroupLabel,
    MenuItem,
    MenuSeparator,
    MenuTrigger,
} from "@ouvrage/ui/menu";
import { AvatarStack, Badge } from "@ouvrage/ui/table";
import { DocumentMenu } from "@/components/projects/document-menu";
import { DocumentBadge } from "@/components/projects/project-status";
import { BreadcrumbBar } from "@/components/shell/breadcrumb-bar";
import { timeAgo } from "@/libs/time-ago";
import { PHONE, useMedia } from "@/libs/use-media";
import type { Saving } from "./use-sync";

/** What comes after each status, and where the button leads. */
const NEXT: Record<DocumentStatus, { step: "submit" | "approve" | "reopen"; to: DocumentStatus }> = {
    draft: { step: "submit", to: "review" },
    review: { step: "approve", to: "approved" },
    approved: { step: "reopen", to: "draft" },
};

const EXPORTS = [
    ["word", "docx", "file-word", "text-link"],
    ["pdf", "pdf", "file-pdf", "text-danger"],
    ["markdown", "md", "file-markdown", "text-graphite"],
] as const;

const buttonSize = "px-3.5 text-sm tracking-normal";

function ExportItems({ onExport }: { onExport: (format: ExportFormat) => void }) {
    const { t } = useTranslation();
    return EXPORTS.map(([name, format, icon, colour]) => (
        <MenuItem key={format} value={format} onSelect={() => onExport(format)}>
            <Icon name={icon} className={colour} />
            {t(`editor.exports.${name}`)}
        </MenuItem>
    ));
}

function ExportMenu({
    exporting,
    onExport,
}: {
    exporting: boolean;
    onExport: (format: ExportFormat) => void;
}) {
    const { t } = useTranslation();
    return (
        <>
            <span role="status" className="sr-only">
                {exporting && t("editor.exporting")}
            </span>
            <Menu>
                <MenuTrigger
                    disabled={exporting}
                    className={buttonClass(
                        "outline",
                        "md",
                        `${buttonSize} gap-1.5 pe-2.5 data-open:bg-hover`,
                    )}
                >
                    {t(exporting ? "editor.exporting" : "editor.export")}
                    <Icon name="chevron-down" />
                </MenuTrigger>
                <MenuContent align="end" className="min-w-44">
                    <ExportItems onExport={onExport} />
                </MenuContent>
            </Menu>
        </>
    );
}

export function DocumentHeader({
    document,
    saving,
    openIssues,
    busy,
    exporting,
    onExport,
    onStatus,
    onHistory,
    onReview,
    onFind,
    history,
}: {
    document: DocumentDetails;
    saving: Saving["state"];
    openIssues: number;
    /** A change of status is on its way. */
    busy: boolean;
    /** A file is being made. */
    exporting: boolean;
    onExport: (format: ExportFormat) => void;
    onStatus: (status: DocumentStatus) => void;
    onHistory: () => void;
    /** Goes to the first open issue. */
    onReview: () => void;
    onFind: () => void;
    /** Set while the history is open; without `onRestore` the version shown can't be restored. */
    history: { onClose: () => void; onRestore: (() => void) | undefined } | null;
}) {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const [asking, setAsking] = useState(false);
    const phone = useMedia(PHONE);
    const { title, status, project, here, updatedAt, archived, audited } = document;
    const { step, to } = NEXT[status];
    const openAudit = () =>
        void navigate({
            to: "/projects/$id/documents/$documentId/audit",
            params: { id: project.id, documentId: document.id },
        });
    const actions = history ? (
        <div className="flex shrink-0 items-center gap-2.5">
            {!phone && <ExportMenu exporting={exporting} onExport={onExport} />}
            {phone ? (
                <IconButton
                    icon="add"
                    iconClassName="rotate-45 size-5"
                    label={t("editor.history.close")}
                    onClick={history.onClose}
                />
            ) : (
                <Button variant="outline" className={buttonSize} onClick={history.onClose}>
                    {t("editor.history.close")}
                </Button>
            )}
            {history.onRestore && (
                <Button className={buttonSize} disabled={busy} onClick={history.onRestore}>
                    {t("editor.history.restore")}
                </Button>
            )}
        </div>
    ) : (
        <div className="flex shrink-0 items-center gap-2.5">
            <span
                role="status"
                title={saving === "unreached" ? t("editor.unreachedHint") : undefined}
                className={`font-display text-sm font-medium whitespace-nowrap ${saving === "saved" ? "text-muted max-2xl:sr-only" : "text-danger"}`}
            >
                {saving === "saved"
                    ? t("editor.saved", { time: timeAgo(updatedAt, i18n.resolvedLanguage) })
                    : t(`editor.${saving}`)}
            </span>
            {here.length > 0 && !phone && (
                <span className="mx-1 flex items-center">
                    <span className="sr-only">{t("editor.here")}</span>
                    <AvatarStack people={here} />
                </span>
            )}
            {!phone && (
                <>
                    {audited && (
                        <IconButton
                            icon="document-search"
                            iconClassName="size-5"
                            label={t("audit.open")}
                            onClick={openAudit}
                        />
                    )}
                    <IconButton
                        icon="history"
                        iconClassName="size-5"
                        label={t("editor.history.label")}
                        onClick={onHistory}
                    />
                    <ExportMenu exporting={exporting} onExport={onExport} />
                </>
            )}
            {!archived && (
                <Button
                    variant={step === "reopen" ? "outline" : "primary"}
                    className={buttonSize}
                    disabled={busy}
                    onClick={() => (step !== "reopen" && openIssues ? setAsking(true) : onStatus(to))}
                >
                    {t(`editor.steps.${step}`)}
                </Button>
            )}
            {(!archived || phone) && (
                <DocumentMenu
                    document={document}
                    locked={archived}
                    canRemove={document.canRemove ?? false}
                    onRemoved={() =>
                        navigate({ to: "/projects/$id", params: { id: project.id }, replace: true })
                    }
                    className="-me-2"
                >
                    {phone && (
                        <>
                            <MenuItem value="find" onSelect={onFind}>
                                <Icon name="search" className="size-5" />
                                {t("editor.find.label")}
                            </MenuItem>
                            {audited && (
                                <MenuItem value="audit" onSelect={openAudit}>
                                    <Icon name="document-search" className="size-5" />
                                    {t("audit.open")}
                                </MenuItem>
                            )}
                            <MenuItem value="history" onSelect={onHistory}>
                                <Icon name="history" />
                                {t("editor.history.label")}
                            </MenuItem>
                            <MenuSeparator />
                            <MenuGroup>
                                <MenuGroupLabel>{t("editor.export")}</MenuGroupLabel>
                                <ExportItems onExport={onExport} />
                            </MenuGroup>
                        </>
                    )}
                </DocumentMenu>
            )}
        </div>
    );
    return (
        <>
            <BreadcrumbBar
                to="/projects"
                parent={t("projects.title")}
                trail={[{ to: "/projects/$id", params: { id: project.id }, name: project.name }]}
                actions={actions}
            >
                <span className="flex items-center gap-3">
                    <span className="truncate" title={title}>
                        {title}
                    </span>
                    {!history && !phone && <DocumentBadge status={status} />}
                    {archived && <Badge>{t("projects.archive.badge")}</Badge>}
                </span>
            </BreadcrumbBar>
            <AlertDialog open={asking} onOpenChange={setAsking}>
                <AlertDialogBackdrop />
                <AlertDialogContent>
                    <AlertDialogTitle>{t("editor.unsettledTitle", { count: openIssues })}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {t(`editor.unsettledBody.${status === "draft" ? "submit" : "approve"}`)}
                    </AlertDialogDescription>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                        <AlertDialogClose value="review" className="px-3 tracking-normal" onClick={onReview}>
                            {t("editor.reviewIssues")}
                        </AlertDialogClose>
                        <AlertDialogClose
                            value="confirm"
                            variant="primary"
                            className="px-3 tracking-normal"
                            onClick={() => onStatus(to)}
                        >
                            {t(`editor.anyway.${status === "draft" ? "submit" : "approve"}`)}
                        </AlertDialogClose>
                    </div>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
