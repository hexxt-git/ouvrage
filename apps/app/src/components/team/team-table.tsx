import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MEMBER_ROLES, type MemberRole } from "@ouvrage/shared";
import {
    AlertDialog,
    AlertDialogBackdrop,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
} from "@ouvrage/ui/alert-dialog";
import { Icon } from "@ouvrage/ui/icon";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ouvrage/ui/menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ouvrage/ui/select";
import { Skeleton } from "@ouvrage/ui/skeleton";
import {
    Avatar,
    Badge,
    Table,
    TableCard,
    TableCell,
    TableEmpty,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
    TableSkeleton,
    TableSortHeader,
    TableToolbar,
} from "@ouvrage/ui/table";
import { buttonClass } from "@ouvrage/ui/button";
import { SearchInput } from "@/components/common/search-input";
import { COLUMNS, sortOf, STATUSES, toggleSort, type Column, type Status, type TeamView } from "./team-view";

export type TeamMember = {
    id: string;
    userId: string;
    name: string;
    email: string;
    role: MemberRole;
    jobTitle: string | null;
    createdAt: Date;
};

export type TeamInvitation = {
    id: string;
    email: string;
    role: MemberRole;
    expiresAt: Date;
    createdAt: Date;
    inviterName: string;
};

type Row =
    | {
          kind: "member";
          status: "active";
          member: TeamMember;
          name: string;
          email: string;
          role: MemberRole;
          added: Date;
      }
    | {
          kind: "invitation";
          status: "invited" | "expired";
          invitation: TeamInvitation;
          name: string;
          email: string;
          role: MemberRole;
          added: Date;
      };

export type TeamActions = {
    setRole: (member: TeamMember, role: MemberRole) => Promise<void>;
    remove: (member: TeamMember) => Promise<void>;
    leave: () => Promise<void>;
    resend: (invitation: TeamInvitation) => Promise<void>;
    revoke: (invitation: TeamInvitation) => Promise<void>;
};

type Confirm =
    | { kind: "remove"; member: TeamMember }
    | { kind: "leave" }
    | { kind: "revoke"; invitation: TeamInvitation };

const SKELETON_CELLS = [
    <div className="flex items-center gap-3.5">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="h-6 w-48" />
    </div>,
    <Skeleton className="h-6 w-40" />,
    <Skeleton className="h-7 w-18 rounded-full" />,
    <Skeleton className="h-6 w-24" />,
    null,
];

const TONES = { active: "positive", invited: "waiting", expired: "negative" } as const;

/** Members and pending invitations in one table: search, filter, sort, and act on each row. */
export function TeamTable({
    state = "ready",
    members,
    invitations,
    meId,
    isAdmin,
    workspace,
    actions,
    view,
    onViewChange,
}: {
    state?: "loading" | "failed" | "ready";
    members: TeamMember[];
    invitations: TeamInvitation[];
    meId: string;
    isAdmin: boolean;
    workspace: string;
    actions: TeamActions;
    view: TeamView;
    onViewChange: (view: TeamView) => void;
}) {
    const { t, i18n } = useTranslation();
    const [query, setQuery] = useState("");
    const { role = "all", status = "all" } = view;
    const sort = sortOf(view);
    const [confirm, setConfirm] = useState<Confirm | null>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);

    const ask = (value: Confirm) => {
        setConfirm(value);
        setConfirmOpen(true);
    };
    const change = (patch: TeamView) => onViewChange({ ...view, ...patch });

    const rows: Row[] = [
        ...members.map((member): Row => ({
            kind: "member",
            status: "active",
            member,
            name: member.name,
            email: member.email,
            role: member.role,
            added: member.createdAt,
        })),
        ...invitations.map((invitation): Row => ({
            kind: "invitation",
            status: invitation.expiresAt.getTime() <= Date.now() ? "expired" : "invited",
            invitation,
            name: invitation.email,
            email: invitation.email,
            role: invitation.role,
            added: invitation.createdAt,
        })),
    ];
    const compare: Record<Column, (a: Row, b: Row) => number> = {
        member: (a, b) => a.name.localeCompare(b.name, i18n.resolvedLanguage),
        role: (a, b) => MEMBER_ROLES.indexOf(a.role) - MEMBER_ROLES.indexOf(b.role),
        status: (a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status),
        added: (a, b) => a.added.getTime() - b.added.getTime(),
    };
    const needle = query.trim().toLowerCase();
    const filtered = rows
        .filter(
            (row) =>
                (role === "all" || row.role === role) &&
                (status === "all" || row.status === status) &&
                (!needle ||
                    row.name.toLowerCase().includes(needle) ||
                    row.email.toLowerCase().includes(needle)),
        )
        .sort(
            (a, b) =>
                (sort.direction === "asc" ? 1 : -1) * compare[sort.column](a, b) ||
                b.added.getTime() - a.added.getTime(),
        );
    const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    const filterClass = "h-11 w-auto min-w-36 border-table-line text-sm max-md:min-w-0 max-md:flex-1";

    return (
        <TableCard>
            <TableToolbar>
                <SearchInput
                    label={t("team.search")}
                    value={query}
                    onValueChange={setQuery}
                    className="min-w-60 flex-1 max-md:basis-full"
                    inputClassName="h-11 border-table-line"
                />
                <Select
                    value={role}
                    onValueChange={(value) =>
                        value && change({ role: value === "all" ? undefined : (value as MemberRole) })
                    }
                >
                    <SelectTrigger aria-label={t("team.filterRole")} className={filterClass}>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">{t("team.allRoles")}</SelectItem>
                        <SelectItem value="admin">{t("roles.admin")}</SelectItem>
                        <SelectItem value="member">{t("roles.member")}</SelectItem>
                    </SelectContent>
                </Select>
                <Select
                    value={status}
                    onValueChange={(value) =>
                        value && change({ status: value === "all" ? undefined : (value as Status) })
                    }
                >
                    <SelectTrigger aria-label={t("team.filterStatus")} className={filterClass}>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">{t("team.allStatuses")}</SelectItem>
                        <SelectItem value="active">{t("team.active")}</SelectItem>
                        <SelectItem value="invited">{t("team.invited")}</SelectItem>
                        <SelectItem value="expired">{t("team.expired")}</SelectItem>
                    </SelectContent>
                </Select>
            </TableToolbar>
            <Table aria-busy={state === "loading"} stacked className="[--lead:3.625rem]">
                <TableHead>
                    <tr>
                        {COLUMNS.map((column) => (
                            <TableSortHeader
                                key={column}
                                className={column === "member" ? "w-[45%]" : undefined}
                                direction={sort.column === column ? sort.direction : null}
                                onSort={() => change(toggleSort(view, column))}
                            >
                                {t(`team.columns.${column}`)}
                            </TableSortHeader>
                        ))}
                        <TableHeader>
                            <span className="sr-only">{t("team.columns.actions")}</span>
                        </TableHeader>
                    </tr>
                </TableHead>
                <tbody>
                    {filtered.map((row) => (
                        <TableRow
                            key={`${row.kind}-${row.kind === "member" ? row.member.id : row.invitation.id}`}
                        >
                            <TableCell>
                                <div className="flex items-center gap-3.5">
                                    <Avatar name={row.name} email={row.email} className="size-11" />
                                    <div className="flex min-w-0 flex-col gap-0.5">
                                        <span className="flex items-center gap-2">
                                            <span className="truncate text-[16px] font-semibold">
                                                {row.name}
                                            </span>
                                            {row.kind === "member" && row.member.userId === meId && (
                                                <span className="text-sm font-medium text-muted">
                                                    {t("team.you")}
                                                </span>
                                            )}
                                        </span>
                                        <span className="truncate text-sm font-medium text-muted">
                                            {row.kind === "member"
                                                ? row.member.jobTitle
                                                    ? `${row.email} · ${row.member.jobTitle}`
                                                    : row.email
                                                : t("team.invitedBy", { name: row.invitation.inviterName })}
                                        </span>
                                    </div>
                                </div>
                            </TableCell>
                            <TableCell>
                                <div className="flex flex-col gap-0.5">
                                    <span className="font-semibold max-md:text-sm">
                                        {t(`roles.${row.role}`)}
                                    </span>
                                    <span className="text-sm font-medium text-muted max-md:hidden">
                                        {t(`roleDescriptions.${row.role}`)}
                                    </span>
                                </div>
                            </TableCell>
                            <TableCell>
                                <Badge tone={TONES[row.status]} dot>
                                    {t(`team.${row.status}`)}
                                </Badge>
                            </TableCell>
                            <TableCell className="text-sm font-medium whitespace-nowrap text-ink-soft max-md:text-muted">
                                {date.format(row.added)}
                            </TableCell>
                            <TableCell className="w-16 text-end">
                                <RowMenu
                                    row={row}
                                    meId={meId}
                                    isAdmin={isAdmin}
                                    actions={actions}
                                    ask={ask}
                                />
                            </TableCell>
                        </TableRow>
                    ))}
                    {state === "loading" && <TableSkeleton rows={6} cells={SKELETON_CELLS} />}
                    {state !== "loading" && !filtered.length && (
                        <TableEmpty colSpan={5}>
                            {t(state === "failed" ? "team.failed" : "team.empty")}
                        </TableEmpty>
                    )}
                </tbody>
            </Table>
            <TableFooter>
                {state === "loading" ? (
                    <Skeleton className="my-0.5 w-20" />
                ) : (
                    <p className="font-display text-sm font-medium text-muted">
                        {state === "ready" ? t("team.showing", { count: filtered.length }) : "\u00a0"}
                    </p>
                )}
            </TableFooter>

            <AlertDialog
                open={confirmOpen}
                onOpenChange={(open, details) => {
                    setConfirmOpen(open);
                    if (open || details.returnValue !== "confirm" || !confirm) return;
                    if (confirm.kind === "remove") void actions.remove(confirm.member);
                    if (confirm.kind === "leave") void actions.leave();
                    if (confirm.kind === "revoke") void actions.revoke(confirm.invitation);
                }}
            >
                <AlertDialogBackdrop />
                <AlertDialogContent>
                    <AlertDialogTitle>
                        {confirm?.kind === "remove" && t("team.removeTitle", { name: confirm.member.name })}
                        {confirm?.kind === "leave" && t("team.leaveTitle", { workspace })}
                        {confirm?.kind === "revoke" &&
                            t("team.revokeTitle", { email: confirm.invitation.email })}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {confirm?.kind === "remove" && t("team.removeBody", { workspace })}
                        {confirm?.kind === "leave" && t("team.leaveBody")}
                        {confirm?.kind === "revoke" && t("team.revokeBody")}
                    </AlertDialogDescription>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                        <AlertDialogClose value="cancel">{t("common.cancel")}</AlertDialogClose>
                        <AlertDialogClose
                            value="confirm"
                            variant="danger"
                            data-agent-confirm={
                                confirm?.kind === "leave"
                                    ? t("team.leave")
                                    : confirm?.kind === "revoke"
                                      ? t("team.revoke")
                                      : t("team.remove")
                            }
                        >
                            {confirm?.kind === "leave"
                                ? t("team.leave")
                                : confirm?.kind === "revoke"
                                  ? t("team.revoke")
                                  : t("team.remove")}
                        </AlertDialogClose>
                    </div>
                </AlertDialogContent>
            </AlertDialog>
        </TableCard>
    );
}

function RowMenu({
    row,
    meId,
    isAdmin,
    actions,
    ask,
}: {
    row: Row;
    meId: string;
    isAdmin: boolean;
    actions: TeamActions;
    ask: (value: Confirm) => void;
}) {
    const { t } = useTranslation();
    const isMe = row.kind === "member" && row.member.userId === meId;
    if (!isAdmin && !isMe) return null;

    return (
        <Menu>
            <MenuTrigger
                aria-label={t("team.rowActions", { name: row.name })}
                className={buttonClass("ghost", "md", "size-9.5 px-0 hover:bg-ink/6 data-open:bg-ink/6")}
            >
                <Icon name="more" className="text-ink-soft" />
            </MenuTrigger>
            <MenuContent align="end">
                {row.kind === "member" && isAdmin && (
                    <MenuItem
                        value="role"
                        onSelect={() =>
                            void actions.setRole(row.member, row.member.role === "admin" ? "member" : "admin")
                        }
                    >
                        {row.member.role === "admin" ? t("team.makeMember") : t("team.makeAdmin")}
                    </MenuItem>
                )}
                {row.kind === "invitation" && (
                    <>
                        <MenuItem value="resend" onSelect={() => void actions.resend(row.invitation)}>
                            {t("team.resend")}
                        </MenuItem>
                        <MenuSeparator />
                        <MenuItem
                            value="revoke"
                            destructive
                            onSelect={() => ask({ kind: "revoke", invitation: row.invitation })}
                        >
                            {t("team.revoke")}
                        </MenuItem>
                    </>
                )}
                {row.kind === "member" && !isMe && isAdmin && (
                    <>
                        <MenuSeparator />
                        <MenuItem
                            value="remove"
                            destructive
                            onSelect={() => ask({ kind: "remove", member: row.member })}
                        >
                            {t("team.remove")}
                        </MenuItem>
                    </>
                )}
                {isMe && (
                    <>
                        {isAdmin && <MenuSeparator />}
                        <MenuItem value="leave" destructive onSelect={() => ask({ kind: "leave" })}>
                            {t("team.leave")}
                        </MenuItem>
                    </>
                )}
            </MenuContent>
        </Menu>
    );
}
